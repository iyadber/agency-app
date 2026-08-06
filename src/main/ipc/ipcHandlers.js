const { ipcMain } = require('electron');

// Load activation IPC handlers
require('./activationHandlers');

// Use the shared Prisma client from database manager
const { prisma } = require('../database/databaseManager');

// Helper function to update reservation payment status
const updateReservationPaymentStatus = async (reservationId, transactionClient = null) => {
  try {
    // Use transaction client if provided, otherwise use global prisma
    const client = transactionClient || prisma;
    
    // Get reservation with payments in one efficient query
    const reservation = await client.reservation.findUnique({
      where: { 
        id: typeof reservationId === 'string' ? parseInt(reservationId, 10) : reservationId 
      },
      include: {
        payments: true
      }
    });

    if (!reservation) {
      throw new Error(`Reservation with ID ${reservationId} not found`);
    }

    // Calculate total payments (excluding rejected payments)
    const totalPaid = reservation.payments
      .filter(payment => payment.verification_status !== 'rejected')
      .reduce((sum, payment) => sum + payment.amount, 0);
    
    // Determine payment status
    let paymentStatus = 'pending';
    if (totalPaid >= reservation.adjusted_price) {
      paymentStatus = 'completed';
    } else if (totalPaid > 0) {
      paymentStatus = 'partial';
    }

    // Update reservation payment status - only if it's changed
    if (reservation.payment_status !== paymentStatus) {
      await client.reservation.update({
        where: { id: reservation.id },
        data: { payment_status: paymentStatus }
      });
    }

    return { totalPaid, paymentStatus };
  } catch (error) {
    console.error(`Failed to update payment status for reservation ${reservationId}:`, error);
    throw error;
  }
};

// Helper function to check and update scheduled payment status
const checkAndUpdateScheduledPayments = async () => {
  try {
    // Get current date at start of day for consistent comparison
    const now = new Date();
    const currentDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    // Find all pending scheduled payments that are past due
    const overduePayments = await prisma.scheduledPayment.findMany({
      where: {
        status: 'pending',
        due_date: {
          lt: currentDate
        }
      }
    });
    
    // Update status of all overdue payments
    if (overduePayments.length > 0) {
      await Promise.all(overduePayments.map(payment => {
        return prisma.scheduledPayment.update({
          where: { id: payment.id },
          data: { status: 'overdue' }
        });
      }));
      
      console.log(`Updated ${overduePayments.length} scheduled payments to overdue status`);
    }
    
    return { success: true, updatedCount: overduePayments.length };
  } catch (error) {
    console.error('Failed to check and update scheduled payments:', error);
    return { success: false, error: error.message };
  }
};

// Call this function daily or when app starts
checkAndUpdateScheduledPayments();

// Set up periodic checking for overdue payments (every hour)
let overduePaymentCheckInterval = null;

const startPeriodicOverduePaymentChecking = () => {
  // Clear any existing interval
  if (overduePaymentCheckInterval) {
    clearInterval(overduePaymentCheckInterval);
  }
  
  // Set up new interval to check every hour (3600000 milliseconds)
  overduePaymentCheckInterval = setInterval(async () => {
    console.log('Running periodic overdue payment check...');
    try {
      const result = await checkAndUpdateScheduledPayments();
      if (result.success && result.updatedCount > 0) {
        console.log(`Periodic check: Updated ${result.updatedCount} scheduled payments to overdue status`);
      }
    } catch (error) {
      console.error('Error during periodic overdue payment check:', error);
    }
  }, 3600000); // 1 hour = 3600000 milliseconds
  
  console.log('Periodic overdue payment checking started (every hour)');
};

// Start the periodic checking
startPeriodicOverduePaymentChecking();

// Function to stop periodic checking (for cleanup)
const stopPeriodicOverduePaymentChecking = () => {
  if (overduePaymentCheckInterval) {
    clearInterval(overduePaymentCheckInterval);
    overduePaymentCheckInterval = null;
    console.log('Periodic overdue payment checking stopped');
  }
};

// Clean up interval when app is closing
const { app } = require('electron');
app.on('before-quit', () => {
  stopPeriodicOverduePaymentChecking();
});

// Customer related IPC handlers
ipcMain.handle('customers:getAll', async () => {
  try {
    const customers = await prisma.customer.findMany({
      orderBy: {
        creation_date: 'desc'
      }
    });
    return { success: true, data: customers };
  } catch (error) {
    console.error('Failed to get customers:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('customers:getById', async (_, id) => {
  try {
    // Convert id to integer
    const customerId = parseInt(id, 10);
    
    if (isNaN(customerId)) {
      throw new Error(`Invalid customer ID: ${id}`);
    }
    
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        reservations: {
          include: {
            reservation: {
              include: {
                trip: true,
                payments: true
              }
            }
          }
        }
      }
    });
    return { success: true, data: customer };
  } catch (error) {
    console.error(`Failed to get customer with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('customers:create', async (_, customerData) => {
  try {
    // Check if passport number is unique before creating
    const existingCustomer = await prisma.customer.findUnique({
      where: { passport_number: customerData.passport_number }
    });
    
    if (existingCustomer) {
      return { 
        success: false, 
        error: 'Passport number already exists' 
      };
    }

    // Handle image upload if provided
    let imagePath = null;
    if (customerData.image_data && customerData.image_name) {
      try {
        const fs = require('fs').promises;
        const path = require('path');
        const { app } = require('electron');
        
        // Create customer images directory if it doesn't exist
        const userDataPath = app.getPath('userData');
        const imagesDir = path.join(userDataPath, 'customer-images');
        await fs.mkdir(imagesDir, { recursive: true });
        
        // Generate unique filename
        const timestamp = Date.now();
        const extension = path.extname(customerData.image_name);
        const filename = `customer_${timestamp}${extension}`;
        const fullPath = path.join(imagesDir, filename);
        
        // Convert base64 to buffer and save
        const base64Data = customerData.image_data.replace(/^data:image\/[a-z]+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');
        await fs.writeFile(fullPath, buffer);
        
        imagePath = fullPath;
      } catch (imageError) {
        console.error('Error saving customer image:', imageError);
        // Continue without image if image saving fails
      }
    }

    // Prepare customer data for database
    const dbCustomerData = {
      name: customerData.name,
      surname: customerData.surname,
      passport_number: customerData.passport_number,
      phone_number: customerData.phone_number || null,
      email: customerData.email || null,
      image_path: imagePath
    };
    
    const customer = await prisma.customer.create({
      data: dbCustomerData
    });
    return { success: true, data: customer };
  } catch (error) {
    console.error('Failed to create customer:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('customers:update', async (_, { id, ...customerData }) => {
  try {
    // Check if passport number is unique before updating
    if (customerData.passport_number) {
      const existingCustomer = await prisma.customer.findFirst({
        where: {
          passport_number: customerData.passport_number,
          NOT: { id }
        }
      });
      
      if (existingCustomer) {
        return { 
          success: false, 
          error: 'Passport number already exists' 
        };
      }
    }

    // Handle image upload if provided
    let imagePath = customerData.image_path; // Keep existing path by default
    if (customerData.image_data && customerData.image_name) {
      try {
        const fs = require('fs').promises;
        const path = require('path');
        const { app } = require('electron');
        
        // Get current customer to potentially clean up old image
        const currentCustomer = await prisma.customer.findUnique({
          where: { id }
        });
        
        // Create customer images directory if it doesn't exist
        const userDataPath = app.getPath('userData');
        const imagesDir = path.join(userDataPath, 'customer-images');
        await fs.mkdir(imagesDir, { recursive: true });
        
        // Generate unique filename
        const timestamp = Date.now();
        const extension = path.extname(customerData.image_name);
        const filename = `customer_${timestamp}${extension}`;
        const fullPath = path.join(imagesDir, filename);
        
        // Convert base64 to buffer and save
        const base64Data = customerData.image_data.replace(/^data:image\/[a-z]+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');
        await fs.writeFile(fullPath, buffer);
        
        // Delete old image if it exists and is different
        if (currentCustomer?.image_path && currentCustomer.image_path !== fullPath) {
          try {
            await fs.unlink(currentCustomer.image_path);
          } catch (deleteError) {
            console.error('Error deleting old customer image:', deleteError);
          }
        }
        
        imagePath = fullPath;
      } catch (imageError) {
        console.error('Error saving customer image:', imageError);
        // Keep existing image path if saving fails
      }
    }

    // Prepare customer data for database
    const dbCustomerData = {
      name: customerData.name,
      surname: customerData.surname,
      passport_number: customerData.passport_number,
      phone_number: customerData.phone_number || null,
      email: customerData.email || null,
      image_path: imagePath
    };
    
    const customer = await prisma.customer.update({
      where: { id },
      data: dbCustomerData
    });
    return { success: true, data: customer };
  } catch (error) {
    console.error(`Failed to update customer with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('customers:delete', async (_, id) => {
  try {
    // Check if customer has any reservations
    const customerWithReservations = await prisma.customer.findUnique({
      where: { id },
      include: {
        reservations: {
          include: {
            reservation: {
              include: {
                payments: true
              }
            }
          }
        }
      }
    });
    
    if (!customerWithReservations) {
      return { success: false, error: 'Customer not found' };
    }
    
    // Check if customer has any reservations
    if (customerWithReservations.reservations.length > 0) {
      return { 
        success: false, 
        error: 'CUSTOMER_HAS_RESERVATIONS' 
      };
    }
    
    // Get customer to clean up image file
    const customer = await prisma.customer.findUnique({
      where: { id }
    });
    
    // Delete the customer from database
    await prisma.customer.delete({
      where: { id }
    });
    
    // Clean up image file if it exists
    if (customer?.image_path) {
      try {
        const fs = require('fs').promises;
        await fs.unlink(customer.image_path);
      } catch (imageError) {
        console.error('Error deleting customer image:', imageError);
        // Don't fail the whole operation if image deletion fails
      }
    }
    
    return { success: true };
  } catch (error) {
    console.error(`Failed to delete customer with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// Check if customer can be deleted (has no reservations)
ipcMain.handle('customers:canDelete', async (_, id) => {
  try {
    const customerWithReservations = await prisma.customer.findUnique({
      where: { id },
      include: {
        reservations: true
      }
    });
    
    if (!customerWithReservations) {
      return { success: false, error: 'Customer not found' };
    }
    
    const canDelete = customerWithReservations.reservations.length === 0;
    
    return { 
      success: true, 
      data: { 
        canDelete,
        reservationCount: customerWithReservations.reservations.length
      } 
    };
  } catch (error) {
    console.error(`Failed to check if customer ${id} can be deleted:`, error);
    return { success: false, error: error.message };
  }
});

// Check if passport number exists
ipcMain.handle('customers:checkPassport', async (_, passport_number) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { passport_number }
    });
    return { success: true, exists: !!customer };
  } catch (error) {
    console.error(`Failed to check passport number ${passport_number}:`, error);
    return { success: false, error: error.message };
  }
});

// Import customers from CSV data
ipcMain.handle('customers:importCSV', async (_, csvData) => {
  try {
    // Track results
    let imported = 0;
    const failed = [];

    // Process each customer record
    for (const customer of csvData) {
      try {
        // Check if customer with same passport already exists
        const existingCustomer = await prisma.customer.findUnique({
          where: { passport_number: customer.passport_number }
        });
        
        if (existingCustomer) {
          failed.push({
            record: customer,
            reason: 'Passport number already exists'
          });
          continue;
        }
        
        // Handle image data if present (from XML import)
        let imagePath = null;
        if (customer.image_data && customer.image_type) {
          try {
            const fs = require('fs').promises;
            const path = require('path');
            const { app } = require('electron');
            
            // Create customer images directory if it doesn't exist
            const userDataPath = app.getPath('userData');
            const imagesDir = path.join(userDataPath, 'customer-images');
            await fs.mkdir(imagesDir, { recursive: true });
            
            // Generate unique filename
            const timestamp = Date.now();
            const extension = customer.image_type === 'jpg' ? '.jpg' : '.png';
            const filename = `customer_${customer.passport_number}_${timestamp}${extension}`;
            const fullPath = path.join(imagesDir, filename);
            
            // Convert base64 to buffer and save
            const buffer = Buffer.from(customer.image_data, 'base64');
            await fs.writeFile(fullPath, buffer);
            
            imagePath = fullPath;
          } catch (imageError) {
            console.error('Error saving customer image:', imageError);
            // Continue without image if image saving fails
          }
        }
        
        // Prepare customer data for database (remove image_data and image_type fields)
        const { image_data, image_type, ...customerData } = customer;
        if (imagePath) {
          customerData.image_path = imagePath;
        }
        
        // Create new customer
        await prisma.customer.create({
          data: customerData
        });
        
        imported++;
      } catch (err) {
        failed.push({
          record: customer,
          reason: err.message
        });
      }
    }
    
    return { 
      success: true, 
      stats: {
        total: csvData.length,
        imported,
        failed: failed.length
      },
      failed
    };
  } catch (error) {
    console.error('Failed to import customers:', error);
    return { success: false, error: error.message };
  }
});

// Export all customers to CSV
ipcMain.handle('customers:exportCSV', async () => {
  try {
    const customers = await prisma.customer.findMany({
      orderBy: {
        creation_date: 'desc'
      }
    });
    return { success: true, data: customers };
  } catch (error) {
    console.error('Failed to export customers:', error);
    return { success: false, error: error.message };
  }
});

// Trip related IPC handlers
ipcMain.handle('trips:getAll', async () => {
  try {
    const trips = await prisma.trip.findMany({
      orderBy: {
        departure_date: 'asc'
      }
    });
    return { success: true, data: trips };
  } catch (error) {
    console.error('Failed to get trips:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('trips:getById', async (_, id) => {
  try {
    // Convert id to integer
    const tripId = parseInt(id, 10);
    
    if (isNaN(tripId)) {
      throw new Error(`Invalid trip ID: ${id}`);
    }
    
    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        reservations: {
          include: {
            customers: {
              include: {
                customer: true
              }
            },
            payments: true
          }
        }
      }
    });
    return { success: true, data: trip };
  } catch (error) {
    console.error(`Failed to get trip with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('trips:create', async (_, tripData) => {
  try {
    const trip = await prisma.trip.create({
      data: tripData
    });
    return { success: true, data: trip };
  } catch (error) {
    console.error('Failed to create trip:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('trips:update', async (_, { id, ...tripData }) => {
  try {
    const trip = await prisma.trip.update({
      where: { id },
      data: tripData
    });
    return { success: true, data: trip };
  } catch (error) {
    console.error(`Failed to update trip with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('trips:delete', async (_, id) => {
  try {
    await prisma.trip.delete({
      where: { id }
    });
    return { success: true };
  } catch (error) {
    console.error(`Failed to delete trip with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// Get distinct locations for autocomplete
ipcMain.handle('trips:getLocations', async () => {
  try {
    const locations = await prisma.trip.findMany({
      select: {
        location: true
      },
      distinct: ['location'],
      orderBy: {
        location: 'asc'
      }
    });
    
    // Extract location names and filter out null/empty strings
    const locationNames = locations
      .map(trip => trip.location)
      .filter(location => location && location.trim() !== '')
      .sort();
    
    return { success: true, data: locationNames };
  } catch (error) {
    console.error('Failed to get locations:', error);
    return { success: false, error: error.message };
  }
});

// Reservation related IPC handlers
ipcMain.handle('reservations:getAll', async () => {
  try {
    const reservations = await prisma.reservation.findMany({
      include: {
        trip: true,
        agent: true,
        customers: {
          include: {
            customer: true
          }
        }
      },
      orderBy: {
        reservation_date: 'desc'
      }
    });
    return { success: true, data: reservations };
  } catch (error) {
    console.error('Failed to get reservations:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('reservations:getAllWithPaymentDetails', async () => {
  try {
    const reservations = await prisma.reservation.findMany({
      include: {
        trip: true,
        agent: true,
        customers: {
          include: {
            customer: true
          }
        },
        payments: true
      },
      orderBy: {
        reservation_date: 'desc'
      }
    });

    // Calculate payment status based on payments
    const reservationsWithStatus = reservations.map(reservation => {
      const totalPaid = reservation.payments
        .filter(payment => payment.verification_status !== 'rejected')
        .reduce((sum, payment) => sum + payment.amount, 0);
      const isPaid = Math.abs(totalPaid - reservation.adjusted_price) < 0.01; // Accounting for floating point errors
      const isPartial = totalPaid > 0 && !isPaid;
      
      return {
        ...reservation,
        payment_status: isPaid ? 'completed' : (isPartial ? 'partial' : 'pending')
      };
    });

    return { success: true, data: reservationsWithStatus };
  } catch (error) {
    console.error('Failed to get reservations with payment details:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('reservations:getById', async (_, id) => {
  try {
    // Convert id to integer
    const reservationId = parseInt(id, 10);
    
    if (isNaN(reservationId)) {
      throw new Error(`Invalid reservation ID: ${id}`);
    }
    
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      include: {
        trip: true,
        agent: true,
        customers: {
          include: {
            customer: true
          }
        },
        payments: true
      }
    });
    return { success: true, data: reservation };
  } catch (error) {
    console.error(`Failed to get reservation with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('reservations:create', async (_, reservationData) => {
  try {
    // Extract customers data and agent_id from the input
    const { customers: customersData, agent_id, ...mainData } = reservationData;
    const parsedAgentId = agent_id ? parseInt(agent_id, 10) : null;
    
    // Start a transaction to create reservation and scheduled payments together
    return await prisma.$transaction(
      async (tx) => {
        // Create the reservation with proper nested create format for customers
        const reservation = await tx.reservation.create({
          data: {
            ...mainData,
            agent_id: parsedAgentId,
            customers: {
              create: customersData.map(c => ({
                customer: {
                  connect: {
                    id: c.customer_id
                  }
                }
              }))
            }
          },
          include: {
            trip: true,
            agent: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        });

        // If there's an initial payment amount > 0, create a payment record
        if (reservationData.initial_payment && parseFloat(reservationData.initial_payment) > 0) {
          const initialPaymentAmount = parseFloat(reservationData.initial_payment);
          
          console.log(`Creating initial payment of ${initialPaymentAmount} for reservation ${reservation.id}`);
          
          // Create the payment record (auto-verified as cash payment)
          const initialPayment = await tx.payment.create({
            data: {
              reservation_id: reservation.id,
              amount: initialPaymentAmount,
              payment_method: 'hand', // Default to cash for initial payments
              payment_date: new Date(),
              notes: 'Initial payment made during reservation creation',
              verification_status: 'verified' // Auto-verify initial payments
            }
          });

          console.log(`Successfully created initial payment ${initialPayment.id} for reservation ${reservation.id}`);
        }

        // If payment type is "installments", automatically generate scheduled payments
        if (reservationData.payment_type === 'installments' && 
            reservationData.retail_payment_amount && 
            reservationData.retail_payment_start_date) {
          
          const adjustedPrice = parseFloat(reservationData.adjusted_price);
          const initialPayment = parseFloat(reservationData.initial_payment || 0);
          const monthlyAmount = parseFloat(reservationData.retail_payment_amount);
          const startDate = new Date(reservationData.retail_payment_start_date);

          // Calculate remaining balance and number of payments needed
          const remainingBalance = adjustedPrice - initialPayment;
          const numberOfPayments = Math.ceil(remainingBalance / monthlyAmount);

          console.log(`Generating ${numberOfPayments} scheduled payments for reservation ${reservation.id}`);
          console.log(`Remaining balance: ${remainingBalance}, Monthly amount: ${monthlyAmount}`);

          // Generate scheduled payments
          const scheduledPayments = [];
          for (let i = 0; i < numberOfPayments; i++) {
            const dueDate = new Date(startDate);
            dueDate.setMonth(dueDate.getMonth() + i);
            
            // For the last payment, adjust the amount to cover any remainder
            let paymentAmount = monthlyAmount;
            if (i === numberOfPayments - 1) {
              const totalScheduledSoFar = monthlyAmount * (numberOfPayments - 1);
              paymentAmount = remainingBalance - totalScheduledSoFar;
            }

            const scheduledPayment = await tx.scheduledPayment.create({
              data: {
                reservation_id: reservation.id,
                due_date: dueDate,
                amount: paymentAmount,
                status: 'pending'
              }
            });
            
            scheduledPayments.push(scheduledPayment);
          }

          console.log(`Successfully created ${scheduledPayments.length} scheduled payments for reservation ${reservation.id}`);
        }

        // Update reservation payment status if initial payment was made
        if (reservationData.initial_payment && parseFloat(reservationData.initial_payment) > 0) {
          const { paymentStatus, totalPaid } = await updateReservationPaymentStatus(reservation.id, tx);
          console.log(`Reservation ${reservation.id} payment status updated to ${paymentStatus} (total paid: ${totalPaid})`);
        }

        return { success: true, data: reservation };
      },
      {
        maxWait: 15000,
        timeout: 15000
      }
    );
  } catch (error) {
    console.error('Failed to create reservation:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('reservations:update', async (_, data) => {
  try {
    const { id, customers: customersData, agent_id, ...updateData } = data;
    const parsedAgentId = agent_id ? parseInt(agent_id, 10) : (agent_id === null ? null : undefined);
    
    // Start a transaction to update reservation and regenerate scheduled payments if needed
    return await prisma.$transaction(
      async (tx) => {
        // Delete existing customer relationships ONLY if customersData is explicitly provided
        if (Array.isArray(customersData)) {
          await tx.reservationCustomer.deleteMany({
            where: { reservation_id: id }
          });
        }
        
        // Then update reservation with new data
        const reservation = await tx.reservation.update({
          where: { id },
          data: {
            ...updateData,
            ...(parsedAgentId !== undefined ? { agent_id: parsedAgentId } : {}),
            ...(Array.isArray(customersData) ? {
              customers: {
                create: customersData.map(c => ({
                  customer: {
                    connect: {
                      id: c.customer_id
                    }
                  }
                }))
              }
            } : {})
          },
          include: {
            trip: true,
            agent: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        });

        // If payment type is "installments", regenerate scheduled payments
        if (updateData.payment_type === 'installments' && 
            updateData.retail_payment_amount && 
            updateData.retail_payment_start_date) {
          
          // Clear existing scheduled payments that haven't been paid yet
          await tx.scheduledPayment.deleteMany({
            where: { 
              reservation_id: id,
              status: 'pending' // Only delete unpaid scheduled payments
            }
          });

          const adjustedPrice = parseFloat(updateData.adjusted_price);
          const initialPayment = parseFloat(updateData.initial_payment || 0);
          const monthlyAmount = parseFloat(updateData.retail_payment_amount);
          const startDate = new Date(updateData.retail_payment_start_date);

          // Calculate remaining balance and number of payments needed
          const remainingBalance = adjustedPrice - initialPayment;
          const numberOfPayments = Math.ceil(remainingBalance / monthlyAmount);

          console.log(`Regenerating ${numberOfPayments} scheduled payments for updated reservation ${id}`);

          // Generate new scheduled payments
          const scheduledPayments = [];
          for (let i = 0; i < numberOfPayments; i++) {
            const dueDate = new Date(startDate);
            dueDate.setMonth(dueDate.getMonth() + i);
            
            // For the last payment, adjust the amount to cover any remainder
            let paymentAmount = monthlyAmount;
            if (i === numberOfPayments - 1) {
              const totalScheduledSoFar = monthlyAmount * (numberOfPayments - 1);
              paymentAmount = remainingBalance - totalScheduledSoFar;
            }

            const scheduledPayment = await tx.scheduledPayment.create({
              data: {
                reservation_id: id,
                due_date: dueDate,
                amount: paymentAmount,
                status: 'pending'
              }
            });
            
            scheduledPayments.push(scheduledPayment);
          }

          console.log(`Successfully regenerated ${scheduledPayments.length} scheduled payments for reservation ${id}`);
        } else if (updateData.payment_type && updateData.payment_type !== 'installments') {
          // If payment type changed to non-installments, clear all pending scheduled payments
          await tx.scheduledPayment.deleteMany({
            where: { 
              reservation_id: id,
              status: 'pending'
            }
          });
          console.log(`Cleared scheduled payments for reservation ${id} (payment type changed to ${updateData.payment_type})`);
        }
        
        return { success: true, data: reservation };
      },
      {
        maxWait: 15000,
        timeout: 15000
      }
    );
  } catch (error) {
    console.error(`Failed to update reservation with ID ${data.id}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('reservations:delete', async (_, id) => {
  try {
    await prisma.reservation.delete({
      where: { id }
    });
    return { success: true };
  } catch (error) {
    console.error(`Failed to delete reservation with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// New handler for canceling a reservation
ipcMain.handle('reservations:cancel', async (_, id) => {
  try {
    const reservation = await prisma.reservation.update({
      where: { id },
      data: {
        status: 'canceled'
      },
      include: {
        trip: true,
        customers: {
          include: {
            customer: true
          }
        },
        payments: true
      }
    });
    
    return { success: true, data: reservation };
  } catch (error) {
    console.error(`Failed to cancel reservation with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// Payment related IPC handlers
ipcMain.handle('payments:getAll', async () => {
  try {
    const payments = await prisma.payment.findMany({
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        }
      },
      orderBy: {
        payment_date: 'desc'
      }
    });
    return { success: true, data: payments };
  } catch (error) {
    console.error('Failed to get payments:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('payments:getPendingVerification', async () => {
  try {
    // Get payments with pending verification status
    // CCP and gold payments need verification, cash payments can be auto-verified
    const payments = await prisma.payment.findMany({
      where: {
        verification_status: 'pending',
        payment_method: {
          in: ['CCP', 'gold']
        }
      },
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        }
      },
      orderBy: {
        payment_date: 'desc'
      }
    });
    return { success: true, data: payments };
  } catch (error) {
    console.error('Failed to get pending verification payments:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('payments:getByVerificationStatus', async (_, status) => {
  try {
    if (!['pending', 'verified', 'rejected', 'all'].includes(status)) {
      throw new Error(`Invalid verification status: ${status}`);
    }
    
    const whereClause = status === 'all' ? {} : { verification_status: status };
    
    const payments = await prisma.payment.findMany({
      where: whereClause,
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        }
      },
      orderBy: {
        payment_date: 'desc'
      }
    });
    return { success: true, data: payments };
  } catch (error) {
    console.error(`Failed to get payments with verification status ${status}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('payments:getByCustomerId', async (_, customerId) => {
  try {
    // Convert id to integer
    const customerIdInt = parseInt(customerId, 10);
    
    if (isNaN(customerIdInt)) {
      throw new Error(`Invalid customer ID: ${customerId}`);
    }
    
    // Find all reservations for this customer
    const reservationsWithCustomer = await prisma.reservationCustomer.findMany({
      where: { customer_id: customerIdInt },
      include: { reservation: true }
    });
    
    // Get all reservation IDs for this customer
    const reservationIds = reservationsWithCustomer.map(rc => rc.reservation_id);
    
    // Get all payments for these reservations
    const payments = await prisma.payment.findMany({
      where: {
        reservation_id: {
          in: reservationIds
        }
      },
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        }
      },
      orderBy: {
        payment_date: 'desc'
      }
    });
    
    return { success: true, data: payments };
  } catch (error) {
    console.error(`Failed to get payments for customer ID ${customerId}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('payments:getByReservationId', async (_, reservationId) => {
  try {
    // Convert id to integer
    const reservationIdInt = parseInt(reservationId, 10);
    
    if (isNaN(reservationIdInt)) {
      throw new Error(`Invalid reservation ID: ${reservationId}`);
    }
    
    // Get all payments for this reservation
    const payments = await prisma.payment.findMany({
      where: {
        reservation_id: reservationIdInt
      },
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        }
      },
      orderBy: {
        payment_date: 'desc'
      }
    });
    
    return { success: true, data: payments };
  } catch (error) {
    console.error(`Failed to get payments for reservation ID ${reservationId}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('payments:verifyPayment', async (_, { id, verificationStatus, notes }) => {
  try {
    if (!['verified', 'rejected'].includes(verificationStatus)) {
      throw new Error(`Invalid verification status: ${verificationStatus}`);
    }
    
    const payment = await prisma.payment.findUnique({
      where: { id },
      include: { reservation: true }
    });
    
    if (!payment) {
      throw new Error(`Payment with ID ${id} not found`);
    }
    
    // For CCP and gold payments, require a reference number
    if (verificationStatus === 'verified' && 
        (payment.payment_method === 'CCP' || payment.payment_method === 'gold') && 
        !payment.reference_number) {
      throw new Error('Cannot verify a CCP or gold payment without a reference number');
    }
    
    // Update payment verification status
    const updatedPayment = await prisma.payment.update({
      where: { id },
      data: { 
        verification_status: verificationStatus,
        notes: notes ? (payment.notes ? `${payment.notes}\n${notes}` : notes) : payment.notes
      },
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        }
      }
    });
    
    // If payment was rejected, we need to update reservation payment status
    if (verificationStatus === 'rejected') {
      await updateReservationPaymentStatus(payment.reservation_id);
    }
    
    return { success: true, data: updatedPayment };
  } catch (error) {
    console.error(`Failed to update payment verification status:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('payments:getById', async (_, id) => {
  try {
    // Convert id to integer
    const paymentId = parseInt(id, 10);
    
    if (isNaN(paymentId)) {
      throw new Error(`Invalid payment ID: ${id}`);
    }
    
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        }
      }
    });
    return { success: true, data: payment };
  } catch (error) {
    console.error(`Failed to get payment with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('payments:create', async (_, paymentData) => {
  try {
    // Start a transaction with increased timeout (10 seconds instead of default 5)
    return await prisma.$transaction(
      async (tx) => {
        // Auto-verify cash payments
        const verificationStatus = paymentData.payment_method === 'hand' ? 'verified' : 'pending';
        
        // Create the payment
        const payment = await tx.payment.create({
          data: {
            ...paymentData,
            verification_status: verificationStatus
          },
          include: {
            reservation: {
              include: {
                trip: true,
                customers: {
                  include: {
                    customer: true
                  }
                }
              }
            }
          }
        });

        // Only update reservation payment status for verified payments
        if (verificationStatus === 'verified') {
          const { paymentStatus, totalPaid } = await updateReservationPaymentStatus(paymentData.reservation_id, tx);
          console.log(`Payment created, reservation ${paymentData.reservation_id} status updated to ${paymentStatus} (paid ${totalPaid})`);
        } else {
          console.log(`Payment created with ${verificationStatus} verification status, payment ID: ${payment.id}`);
        }

        return { success: true, data: payment };
      },
      {
        maxWait: 15000, // maximum time to wait for transaction to start
        timeout: 15000  // maximum time for transaction to complete
      }
    );
  } catch (error) {
    console.error('Failed to create payment:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('payments:update', async (_, { id, ...paymentData }) => {
  try {
    // Start a transaction with increased timeout
    return await prisma.$transaction(
      async (tx) => {
        // Get the original payment to know the reservation ID
        const originalPayment = await tx.payment.findUnique({
          where: { id }
        });

        if (!originalPayment) {
          throw new Error(`Payment with ID ${id} not found`);
        }

        // Update the payment
        const payment = await tx.payment.update({
          where: { id },
          data: paymentData,
          include: {
            reservation: {
              include: {
                trip: true,
                customers: {
                  include: {
                    customer: true
                  }
                }
              }
            }
          }
        });

        // Only update reservation payment status for verified payments
        if (payment.verification_status === 'verified') {
          const { paymentStatus, totalPaid } = await updateReservationPaymentStatus(originalPayment.reservation_id, tx);
          console.log(`Payment updated, reservation ${originalPayment.reservation_id} status updated to ${paymentStatus} (paid ${totalPaid})`);
        } else {
          console.log(`Payment updated with ${payment.verification_status} verification status, payment ID: ${payment.id}`);
        }

        return { success: true, data: payment };
      },
      {
        maxWait: 15000, // maximum time to wait for transaction to start
        timeout: 15000  // maximum time for transaction to complete
      }
    );
  } catch (error) {
    console.error(`Failed to update payment with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('payments:delete', async (_, id) => {
  try {
    // Get the payment with reservation details before deleting
    const payment = await prisma.payment.findUnique({
      where: { id },
      include: { reservation: true }
    });

    if (!payment) {
      throw new Error(`Payment with ID ${id} not found`);
    }

    const reservationId = payment.reservation_id;
    const verificationStatus = payment.verification_status;

    // Delete the payment
    await prisma.payment.delete({
      where: { id }
    });

    // Only update reservation payment status if the payment was verified
    if (verificationStatus === 'verified') {
      // Update the reservation payment status
      await updateReservationPaymentStatus(reservationId);
    }

    return { success: true };
  } catch (error) {
    console.error(`Failed to delete payment with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// Overdue payment management handlers
ipcMain.handle('overduePayments:checkNow', async () => {
  try {
    console.log('Manual overdue payment check triggered from frontend');
    const result = await checkAndUpdateScheduledPayments();
    return result;
  } catch (error) {
    console.error('Failed to perform manual overdue payment check:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('overduePayments:getPeriodicStatus', async () => {
  try {
    return { 
      success: true, 
      data: { 
        isRunning: overduePaymentCheckInterval !== null,
        intervalInMs: 3600000,
        intervalDescription: 'Every hour'
      }
    };
  } catch (error) {
    console.error('Failed to get periodic overdue payment status:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('overduePayments:restart', async () => {
  try {
    console.log('Restarting periodic overdue payment checking from frontend request');
    startPeriodicOverduePaymentChecking();
    return { success: true, message: 'Periodic overdue payment checking restarted' };
  } catch (error) {
    console.error('Failed to restart periodic overdue payment checking:', error);
    return { success: false, error: error.message };
  }
});

// New handlers for scheduled payments
ipcMain.handle('scheduledPayments:getByReservationId', async (_, reservationId) => {
  try {
    // Convert id to integer
    const reservationIdInt = parseInt(reservationId, 10);
    
    if (isNaN(reservationIdInt)) {
      throw new Error(`Invalid reservation ID: ${reservationId}`);
    }
    
    // Get all scheduled payments for this reservation
    const scheduledPayments = await prisma.scheduledPayment.findMany({
      where: {
        reservation_id: reservationIdInt
      },
      orderBy: {
        due_date: 'asc'
      },
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        }
      }
    });
    
    return { success: true, data: scheduledPayments };
  } catch (error) {
    console.error(`Failed to get scheduled payments for reservation ID ${reservationId}:`, error);
    return { success: false, error: error.message };
  }
});

// Get all pending or overdue scheduled payments
ipcMain.handle('scheduledPayments:getPendingAndOverdue', async () => {
  try {
    // Get all pending and overdue scheduled payments
    const scheduledPayments = await prisma.scheduledPayment.findMany({
      where: {
        status: {
          in: ['pending', 'overdue']
        }
      },
      orderBy: [
        { status: 'desc' }, // overdue first
        { due_date: 'asc' }
      ],
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        }
      }
    });
    
    return { success: true, data: scheduledPayments };
  } catch (error) {
    console.error('Failed to get pending and overdue scheduled payments:', error);
    return { success: false, error: error.message };
  }
});

// Generate schedule for retail payment type
ipcMain.handle('scheduledPayments:generateSchedule', async (_, { reservationId, startDate, amount, numberOfPayments }) => {
  try {
    // Convert inputs
    const reservationIdInt = parseInt(reservationId, 10);
    const amountFloat = parseFloat(amount);
    const numberOfPaymentsInt = parseInt(numberOfPayments, 10);
    
    if (isNaN(reservationIdInt) || isNaN(amountFloat) || isNaN(numberOfPaymentsInt)) {
      throw new Error('Invalid inputs for schedule generation');
    }
    
    const startDateObj = new Date(startDate);
    if (isNaN(startDateObj.getTime())) {
      throw new Error('Invalid start date');
    }
    
    // Get the reservation to verify it exists
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationIdInt }
    });
    
    if (!reservation) {
      throw new Error(`Reservation with ID ${reservationId} not found`);
    }
    
    // Clear any existing scheduled payments for this reservation
    await prisma.scheduledPayment.deleteMany({
      where: { reservation_id: reservationIdInt }
    });
    
    // Create scheduled payments for each month
    const scheduledPayments = [];
    
    for (let i = 0; i < numberOfPaymentsInt; i++) {
      const dueDate = new Date(startDateObj);
      dueDate.setMonth(dueDate.getMonth() + i);
      
      const scheduledPayment = await prisma.scheduledPayment.create({
        data: {
          reservation_id: reservationIdInt,
          due_date: dueDate,
          amount: amountFloat,
          status: 'pending'
        }
      });
      
      scheduledPayments.push(scheduledPayment);
    }
    
    // Update the reservation with retail payment details
    await prisma.reservation.update({
      where: { id: reservationIdInt },
      data: {
        retail_payment_amount: amountFloat,
        retail_payment_start_date: startDateObj
      }
    });
    
    return { success: true, data: scheduledPayments };
  } catch (error) {
    console.error('Failed to generate payment schedule:', error);
    return { success: false, error: error.message };
  }
});

// Mark scheduled payment as paid
ipcMain.handle('scheduledPayments:markAsPaid', async (_, { scheduledPaymentId, paymentData }) => {
  try {
    // Start a transaction
    return await prisma.$transaction(
      async (tx) => {
        // Get the scheduled payment
        const scheduledPayment = await tx.scheduledPayment.findUnique({
          where: { id: scheduledPaymentId },
          include: { reservation: true }
        });
        
        if (!scheduledPayment) {
          throw new Error(`Scheduled payment with ID ${scheduledPaymentId} not found`);
        }
        
        // Create a payment linked to the scheduled payment
        const payment = await tx.payment.create({
          data: {
            reservation_id: scheduledPayment.reservation_id,
            amount: paymentData.amount || scheduledPayment.amount,
            payment_method: paymentData.payment_method,
            reference_number: paymentData.reference_number,
            notes: paymentData.notes,
            verification_status: paymentData.payment_method === 'hand' ? 'verified' : 'pending',
            scheduled_payment_id: scheduledPaymentId
          }
        });
        
        // Update the scheduled payment status
        const updatedScheduledPayment = await tx.scheduledPayment.update({
          where: { id: scheduledPaymentId },
          data: {
            status: 'paid',
            payment_date: new Date(),
            notes: paymentData.notes
          }
        });
        
        // Update reservation payment status if payment is verified
        if (payment.verification_status === 'verified') {
          await updateReservationPaymentStatus(scheduledPayment.reservation_id, tx);
        }
        
        return { 
          success: true, 
          data: {
            scheduledPayment: updatedScheduledPayment,
            payment
          }
        };
      },
      {
        maxWait: 15000,
        timeout: 15000
      }
    );
  } catch (error) {
    console.error(`Failed to mark scheduled payment as paid:`, error);
    return { success: false, error: error.message };
  }
});

// ===== NOTIFICATION HANDLERS =====

// Get all notifications with optional filtering
ipcMain.handle('notifications:getAll', async (_, filters = {}) => {
  try {
    const where = {};
    
    // Apply filters
    if (filters.read !== undefined) {
      where.read = filters.read;
    }
    
    if (filters.type) {
      where.type = filters.type;
    }
    
    if (filters.priority) {
      where.priority = filters.priority;
    }
    
    // Only get non-expired notifications
    where.OR = [
      { expires_at: null },
      { expires_at: { gt: new Date() } }
    ];
    
    const notifications = await prisma.notification.findMany({
      where,
      orderBy: [
        { priority: 'desc' },
        { created_at: 'desc' }
      ]
    });
    
    return { success: true, data: notifications };
  } catch (error) {
    console.error('Failed to get notifications:', error);
    return { success: false, error: error.message };
  }
});

// Create a notification
ipcMain.handle('notifications:create', async (_, notificationData) => {
  try {
    const notification = await prisma.notification.create({
      data: notificationData
    });
    return { success: true, data: notification };
  } catch (error) {
    console.error('Failed to create notification:', error);
    return { success: false, error: error.message };
  }
});

// Mark notification as read
ipcMain.handle('notifications:markAsRead', async (_, id) => {
  try {
    const notification = await prisma.notification.update({
      where: { id },
      data: { 
        read: true,
        read_at: new Date()
      }
    });
    return { success: true, data: notification };
  } catch (error) {
    console.error('Failed to mark notification as read:', error);
    return { success: false, error: error.message };
  }
});

// Mark all notifications as read
ipcMain.handle('notifications:markAllAsRead', async () => {
  try {
    const result = await prisma.notification.updateMany({
      where: { read: false },
      data: { 
        read: true,
        read_at: new Date()
      }
    });
    return { success: true, data: { count: result.count } };
  } catch (error) {
    console.error('Failed to mark all notifications as read:', error);
    return { success: false, error: error.message };
  }
});

// Delete a notification
ipcMain.handle('notifications:delete', async (_, id) => {
  try {
    await prisma.notification.delete({
      where: { id }
    });
    return { success: true };
  } catch (error) {
    console.error('Failed to delete notification:', error);
    return { success: false, error: error.message };
  }
});

// Get notification statistics
ipcMain.handle('notifications:getStats', async () => {
  try {
    const total = await prisma.notification.count({
      where: {
        OR: [
          { expires_at: null },
          { expires_at: { gt: new Date() } }
        ]
      }
    });
    
    const unread = await prisma.notification.count({
      where: {
        read: false,
        OR: [
          { expires_at: null },
          { expires_at: { gt: new Date() } }
        ]
      }
    });
    
    const critical = await prisma.notification.count({
      where: {
        priority: 'critical',
        read: false,
        OR: [
          { expires_at: null },
          { expires_at: { gt: new Date() } }
        ]
      }
    });
    
    return { 
      success: true, 
      data: { total, unread, critical } 
    };
  } catch (error) {
    console.error('Failed to get notification stats:', error);
    return { success: false, error: error.message };
  }
});

// Generate proactive notifications based on business rules
ipcMain.handle('notifications:generateProactive', async () => {
  try {
    const notifications = [];
    const now = new Date();
    
    // 1. Trip reminders (1 week, 3 days, 1 day before departure)
    const upcomingTrips = await prisma.trip.findMany({
      where: {
        status: 'active',
        departure_date: {
          gte: now,
          lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) // Next 7 days
        }
      },
      include: {
        reservations: {
          where: { status: 'active' },
          include: {
            customers: {
              include: { customer: true }
            }
          }
        }
      }
    });

    for (const trip of upcomingTrips) {
      if (trip.reservations.length === 0) continue;
      
      const daysUntilDeparture = Math.ceil((new Date(trip.departure_date) - now) / (1000 * 60 * 60 * 24));
      
      if ([7, 3, 1].includes(daysUntilDeparture)) {
        // Check if notification already exists
        const existingNotification = await prisma.notification.findFirst({
          where: {
            type: 'trip_reminder',
            related_entity_type: 'trip',
            related_entity_id: trip.id,
            created_at: {
              gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) // Created within last 24 hours
            }
          }
        });

        if (!existingNotification) {
          const customerCount = trip.reservations.reduce((sum, res) => sum + res.customers.length, 0);
          
          notifications.push({
            type: 'trip_reminder',
            title: `Trip Departure Reminder`,
            message: `Trip to ${trip.location} departs in ${daysUntilDeparture} day${daysUntilDeparture > 1 ? 's' : ''} (${customerCount} passengers)`,
            related_entity_type: 'trip',
            related_entity_id: trip.id,
            priority: daysUntilDeparture === 1 ? 'high' : 'normal',
            action_url: `/trips/${trip.id}`,
            metadata: JSON.stringify({
              departure_date: trip.departure_date,
              customer_count: customerCount,
              days_until_departure: daysUntilDeparture
            })
          });
        }
      }
    }

    // 2. Overdue payment alerts
    const overduePayments = await prisma.scheduledPayment.findMany({
      where: {
        status: 'pending',
        due_date: {
          lt: now
        }
      },
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: { customer: true }
            }
          }
        }
      }
    });

    for (const payment of overduePayments) {
      const daysOverdue = Math.ceil((now - new Date(payment.due_date)) / (1000 * 60 * 60 * 24));
      
      // Check if notification already exists for this payment
      const existingNotification = await prisma.notification.findFirst({
        where: {
          type: 'payment_alert',
          related_entity_type: 'scheduled_payment',
          related_entity_id: payment.id,
          created_at: {
            gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) // Created within last 24 hours
          }
        }
      });

      if (!existingNotification) {
        const customerNames = payment.reservation.customers.map(rc => 
          `${rc.customer.name} ${rc.customer.surname}`
        ).join(', ');

        notifications.push({
          type: 'payment_alert',
          title: 'Overdue Payment Alert',
          message: `Payment of ${payment.amount} DZD is ${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue for ${customerNames} (${payment.reservation.trip.location})`,
          related_entity_type: 'scheduled_payment',
          related_entity_id: payment.id,
          priority: daysOverdue > 7 ? 'critical' : 'high',
          action_url: `/reservations/${payment.reservation.id}`,
          metadata: JSON.stringify({
            amount: payment.amount,
            due_date: payment.due_date,
            days_overdue: daysOverdue,
            customer_names: customerNames
          })
        });
      }
    }

    // 3. Payment verification status updates
    const pendingVerifications = await prisma.payment.findMany({
      where: {
        verification_status: 'pending'
      },
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: { customer: true }
            }
          }
        }
      }
    });

    for (const payment of pendingVerifications) {
      const daysSincePayment = Math.ceil((now - new Date(payment.payment_date)) / (1000 * 60 * 60 * 24));
      
      // Only alert if payment is older than 1 day
      if (daysSincePayment >= 1) {
        const existingNotification = await prisma.notification.findFirst({
          where: {
            type: 'payment_verification',
            related_entity_type: 'payment',
            related_entity_id: payment.id,
            created_at: {
              gte: new Date(now.getTime() - 24 * 60 * 60 * 1000)
            }
          }
        });

        if (!existingNotification) {
          const customerNames = payment.reservation.customers.map(rc => 
            `${rc.customer.name} ${rc.customer.surname}`
          ).join(', ');

          notifications.push({
            type: 'payment_verification',
            title: 'Payment Verification Needed',
            message: `Payment of ${payment.amount} DZD via ${payment.payment_method} needs verification (${customerNames})`,
            related_entity_type: 'payment',
            related_entity_id: payment.id,
            priority: daysSincePayment > 3 ? 'high' : 'normal',
            action_url: `/recipes`,
            metadata: JSON.stringify({
              amount: payment.amount,
              payment_method: payment.payment_method,
              payment_date: payment.payment_date,
              days_since_payment: daysSincePayment
            })
          });
        }
      }
    }

    // Create all notifications
    if (notifications.length > 0) {
      await prisma.notification.createMany({
        data: notifications
      });
    }

    return { 
      success: true, 
      data: { 
        generated: notifications.length,
        types: {
          trip_reminders: notifications.filter(n => n.type === 'trip_reminder').length,
          payment_alerts: notifications.filter(n => n.type === 'payment_alert').length,
          payment_verifications: notifications.filter(n => n.type === 'payment_verification').length
        }
      }
    };
  } catch (error) {
    console.error('Failed to generate proactive notifications:', error);
    return { success: false, error: error.message };
  }
});

// Clean up expired notifications
ipcMain.handle('notifications:cleanup', async () => {
  try {
    const result = await prisma.notification.deleteMany({
      where: {
        expires_at: {
          lt: new Date()
        }
      }
    });
    
    return { success: true, data: { deleted: result.count } };
  } catch (error) {
    console.error('Failed to cleanup notifications:', error);
    return { success: false, error: error.message };
  }
});

// Clear all notifications and regenerate (for language switching)
ipcMain.handle('notifications:refreshAll', async () => {
  try {
    // Delete all existing notifications
    const deleteResult = await prisma.notification.deleteMany({});
    console.log(`Deleted ${deleteResult.count} old notifications`);
    
    // Generate new notifications
    const notifications = [];
    const now = new Date();
    
    // 1. Trip reminders (1 week, 3 days, 1 day before departure)
    const upcomingTrips = await prisma.trip.findMany({
      where: {
        status: 'active',
        departure_date: {
          gte: now,
          lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) // Next 7 days
        }
      },
      include: {
        reservations: {
          where: { status: 'active' },
          include: {
            customers: {
              include: { customer: true }
            }
          }
        }
      }
    });

    for (const trip of upcomingTrips) {
      if (trip.reservations.length === 0) continue;
      
      const daysUntilDeparture = Math.ceil((new Date(trip.departure_date) - now) / (1000 * 60 * 60 * 24));
      
      if ([7, 3, 1].includes(daysUntilDeparture)) {
        const customerCount = trip.reservations.reduce((sum, res) => sum + res.customers.length, 0);
        
        notifications.push({
          type: 'trip_reminder',
          title: 'notifications.types.trip_reminder',
          message: `notifications.messages.tripReminder|${JSON.stringify({location: trip.location, days: daysUntilDeparture, count: customerCount})}`,
          related_entity_type: 'trip',
          related_entity_id: trip.id,
          priority: daysUntilDeparture === 1 ? 'high' : 'normal',
          action_url: `/trips/${trip.id}`,
          metadata: JSON.stringify({
            departure_date: trip.departure_date,
            customer_count: customerCount,
            days_until_departure: daysUntilDeparture,
            location: trip.location
          })
        });
      }
    }

    // 2. Overdue payment alerts
    const overduePayments = await prisma.scheduledPayment.findMany({
      where: {
        status: 'pending',
        due_date: {
          lt: now
        }
      },
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: { customer: true }
            }
          }
        }
      }
    });

    for (const payment of overduePayments) {
      const daysOverdue = Math.ceil((now - new Date(payment.due_date)) / (1000 * 60 * 60 * 24));
      const customerNames = payment.reservation.customers.map(rc => 
        `${rc.customer.name} ${rc.customer.surname}`
      ).join(', ');

      notifications.push({
        type: 'payment_alert',
        title: 'notifications.types.payment_alert',
        message: `notifications.messages.overduePayment|${JSON.stringify({amount: payment.amount, days: daysOverdue, customers: customerNames, location: payment.reservation.trip.location})}`,
        related_entity_type: 'scheduled_payment',
        related_entity_id: payment.id,
        priority: daysOverdue > 7 ? 'critical' : 'high',
        action_url: `/reservations/${payment.reservation.id}`,
        metadata: JSON.stringify({
          amount: payment.amount,
          due_date: payment.due_date,
          days_overdue: daysOverdue,
          customer_names: customerNames
        })
      });
    }

    // 3. Payment verification status updates
    const pendingVerifications = await prisma.payment.findMany({
      where: {
        verification_status: 'pending'
      },
      include: {
        reservation: {
          include: {
            trip: true,
            customers: {
              include: { customer: true }
            }
          }
        }
      }
    });

    for (const payment of pendingVerifications) {
      const daysSincePayment = Math.ceil((now - new Date(payment.payment_date)) / (1000 * 60 * 60 * 24));
      
      if (daysSincePayment >= 1) {
        const customerNames = payment.reservation.customers.map(rc => 
          `${rc.customer.name} ${rc.customer.surname}`
        ).join(', ');

        notifications.push({
          type: 'payment_verification',
          title: 'notifications.types.payment_verification',
          message: `notifications.messages.paymentVerification|${JSON.stringify({amount: payment.amount, method: payment.payment_method, customers: customerNames})}`,
          related_entity_type: 'payment',
          related_entity_id: payment.id,
          priority: daysSincePayment > 3 ? 'high' : 'normal',
          action_url: `/recipes`,
          metadata: JSON.stringify({
            amount: payment.amount,
            payment_method: payment.payment_method,
            payment_date: payment.payment_date,
            days_since_payment: daysSincePayment
          })
        });
      }
    }

    // Create all notifications
    if (notifications.length > 0) {
      await prisma.notification.createMany({
        data: notifications
      });
    }
    
    return { 
      success: true, 
      data: { 
        deleted: deleteResult.count,
        generated: notifications.length 
      }
    };
  } catch (error) {
    console.error('Failed to refresh notifications:', error);
    return { success: false, error: error.message };
  }
});

// Cost related IPC handlers
ipcMain.handle('costs:getAll', async () => {
  try {
    const costs = await prisma.cost.findMany({
      include: {
        trip: {
          select: {
            id: true,
            location: true,
            departure_date: true
          }
        }
      },
      orderBy: {
        creation_date: 'desc'
      }
    });
    return { success: true, data: costs };
  } catch (error) {
    console.error('Failed to get costs:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('costs:getById', async (_, id) => {
  try {
    const costId = parseInt(id, 10);
    
    if (isNaN(costId)) {
      throw new Error(`Invalid cost ID: ${id}`);
    }
    
    const cost = await prisma.cost.findUnique({
      where: { id: costId },
      include: {
        trip: {
          select: {
            id: true,
            location: true,
            departure_date: true,
            return_date: true
          }
        }
      }
    });
    return { success: true, data: cost };
  } catch (error) {
    console.error(`Failed to get cost with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// Get distinct vendors/suppliers for autocomplete
ipcMain.handle('costs:getVendors', async () => {
  try {
    const vendors = await prisma.cost.findMany({
      select: {
        vendor_supplier: true
      },
      where: {
        vendor_supplier: {
          not: null
        }
      },
      distinct: ['vendor_supplier'],
      orderBy: {
        vendor_supplier: 'asc'
      }
    });
    
    // Extract vendor names and filter out empty strings
    const vendorNames = vendors
      .map(cost => cost.vendor_supplier)
      .filter(vendor => vendor && vendor.trim() !== '')
      .sort();
    
    return { success: true, data: vendorNames };
  } catch (error) {
    console.error('Failed to get vendors:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('costs:create', async (_, costData) => {
  try {
    console.log('Creating cost with data:', JSON.stringify(costData, null, 2));
    
    // Remove fields that don't belong in the Cost model
    const { initial_payment_amount, initial_payment_method, ...validCostData } = costData;
    
    const processedData = { ...validCostData };
    
    // Handle trip relationship properly
    if (processedData.trip_id !== undefined) {
      const tripId = processedData.trip_id;
      delete processedData.trip_id; // Remove trip_id from data
      
      if (tripId && tripId !== '') {
        // Connect to existing trip
        processedData.trip = {
          connect: { id: parseInt(tripId, 10) }
        };
      }
      // If tripId is empty or null, don't set trip relationship
    }
    
    // Convert date strings to Date objects
    if (processedData.transaction_date) {
      processedData.transaction_date = new Date(processedData.transaction_date);
    }
    if (processedData.next_due_date) {
      processedData.next_due_date = new Date(processedData.next_due_date);
    }
    
    console.log('Processed data for Prisma:', JSON.stringify(processedData, null, 2));
    
    const cost = await prisma.cost.create({
      data: processedData,
      include: {
        trip: {
          select: {
            id: true,
            location: true,
            departure_date: true
          }
        }
      }
    });
    return { success: true, data: cost };
  } catch (error) {
    console.error('Failed to create cost:', error);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      meta: error.meta
    });
    return { success: false, error: error.message };
  }
});

ipcMain.handle('costs:update', async (_, { id, ...costData }) => {
  try {
    console.log('Updating cost with ID:', id, 'and data:', JSON.stringify(costData, null, 2));
    
    // Remove fields that don't belong in the Cost model
    const { initial_payment_amount, initial_payment_method, ...validCostData } = costData;
    
    const processedData = { ...validCostData };
    
    // Handle trip relationship properly
    if (processedData.trip_id !== undefined) {
      const tripId = processedData.trip_id;
      delete processedData.trip_id; // Remove trip_id from data
      
      if (tripId && tripId !== '') {
        // Connect to existing trip
        processedData.trip = {
          connect: { id: parseInt(tripId, 10) }
        };
      } else {
        // Disconnect from trip
        processedData.trip = {
          disconnect: true
        };
      }
    }
    
    // Convert date strings to Date objects
    if (processedData.transaction_date) {
      processedData.transaction_date = new Date(processedData.transaction_date);
    }
    if (processedData.next_due_date) {
      processedData.next_due_date = new Date(processedData.next_due_date);
    }
    
    // Update last_update timestamp
    processedData.last_update = new Date();
    
    console.log('Processed data for Prisma update:', JSON.stringify(processedData, null, 2));
    
    const cost = await prisma.cost.update({
      where: { id },
      data: processedData,
      include: {
        trip: {
          select: {
            id: true,
            location: true,
            departure_date: true
          }
        }
      }
    });
    return { success: true, data: cost };
  } catch (error) {
    console.error(`Failed to update cost with ID ${id}:`, error);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      meta: error.meta
    });
    return { success: false, error: error.message };
  }
});

ipcMain.handle('costs:delete', async (_, id) => {
  try {
    await prisma.cost.delete({
      where: { id }
    });
    return { success: true };
  } catch (error) {
    console.error(`Failed to delete cost with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// Get costs by category
ipcMain.handle('costs:getByCategory', async (_, category) => {
  try {
    const costs = await prisma.cost.findMany({
      where: { category },
      include: {
        trip: {
          select: {
            id: true,
            location: true,
            departure_date: true
          }
        }
      },
      orderBy: {
        transaction_date: 'desc'
      }
    });
    return { success: true, data: costs };
  } catch (error) {
    console.error(`Failed to get costs by category ${category}:`, error);
    return { success: false, error: error.message };
  }
});

// Get costs by payment status
ipcMain.handle('costs:getByPaymentStatus', async (_, status) => {
  try {
    const costs = await prisma.cost.findMany({
      where: { payment_status: status },
      include: {
        trip: {
          select: {
            id: true,
            location: true,
            departure_date: true
          }
        }
      },
      orderBy: {
        transaction_date: 'desc'
      }
    });
    return { success: true, data: costs };
  } catch (error) {
    console.error(`Failed to get costs by payment status ${status}:`, error);
    return { success: false, error: error.message };
  }
});

// Get costs by trip
ipcMain.handle('costs:getByTripId', async (_, tripId) => {
  try {
    const costs = await prisma.cost.findMany({
      where: { trip_id: parseInt(tripId, 10) },
      orderBy: {
        transaction_date: 'desc'
      }
    });
    return { success: true, data: costs };
  } catch (error) {
    console.error(`Failed to get costs by trip ID ${tripId}:`, error);
    return { success: false, error: error.message };
  }
});

// Get cost analytics
ipcMain.handle('costs:getAnalytics', async (_, filters = {}) => {
  try {
    const { startDate, endDate, category } = filters;
    
    // Build where clause based on filters
    const whereClause = {};
    
    if (startDate || endDate) {
      whereClause.transaction_date = {};
      if (startDate) {
        whereClause.transaction_date.gte = new Date(startDate);
      }
      if (endDate) {
        whereClause.transaction_date.lte = new Date(endDate);
      }
    }
    
    if (category && category !== 'all') {
      whereClause.category = category;
    }
    
    // Get total costs
    const totalCosts = await prisma.cost.aggregate({
      where: whereClause,
      _sum: { amount: true },
      _count: { id: true }
    });
    
    // Get costs by category
    const costsByCategory = await prisma.cost.groupBy({
      by: ['category'],
      where: whereClause,
      _sum: { amount: true },
      _count: { id: true }
    });
    
    // Get costs by payment status
    const costsByStatus = await prisma.cost.groupBy({
      by: ['payment_status'],
      where: whereClause,
      _sum: { amount: true },
      _count: { id: true }
    });
    
    // Get monthly breakdown for the last 12 months
    const monthlyBreakdown = await prisma.cost.groupBy({
      by: ['transaction_date'],
      where: whereClause,
      _sum: { amount: true },
      _count: { id: true }
    });
    
    return { 
      success: true, 
      data: {
        totalCosts: totalCosts._sum.amount || 0,
        totalCount: totalCosts._count || 0,
        costsByCategory,
        costsByStatus,
        monthlyBreakdown
      }
    };
  } catch (error) {
    console.error('Failed to get cost analytics:', error);
    return { success: false, error: error.message };
  }
});

// Get overdue costs
ipcMain.handle('costs:getOverdue', async () => {
  try {
    const now = new Date();
    const costs = await prisma.cost.findMany({
      where: {
        payment_status: 'pending',
        next_due_date: {
          lt: now
        }
      },
      include: {
        trip: {
          select: {
            id: true,
            location: true,
            departure_date: true
          }
        }
      },
      orderBy: {
        next_due_date: 'asc'
      }
    });
    
    // Update payment status to overdue
    if (costs.length > 0) {
      await prisma.cost.updateMany({
        where: {
          id: {
            in: costs.map(cost => cost.id)
          }
        },
        data: {
          payment_status: 'overdue'
        }
      });
    }
    
    return { success: true, data: costs };
  } catch (error) {
    console.error('Failed to get overdue costs:', error);
    return { success: false, error: error.message };
  }
});

// Helper function to update cost payment status
const updateCostPaymentStatus = async (costId, transactionClient = null) => {
  try {
    // Use transaction client if provided, otherwise use global prisma
    const client = transactionClient || prisma;
    
    // Get cost with payments in one efficient query
    const cost = await client.cost.findUnique({
      where: { 
        id: typeof costId === 'string' ? parseInt(costId, 10) : costId 
      },
      include: {
        payments: true
      }
    });

    if (!cost) {
      throw new Error(`Cost with ID ${costId} not found`);
    }

    // Calculate total payments
    const totalPaid = cost.payments.reduce((sum, payment) => sum + payment.amount, 0);
    
    // Determine payment status based on payments and due dates
    let paymentStatus = 'pending';
    const now = new Date();
    
    if (totalPaid >= cost.amount) {
      paymentStatus = 'paid';
    } else if (totalPaid > 0) {
      paymentStatus = 'partial';
    } else if (cost.next_due_date && new Date(cost.next_due_date) < now) {
      // Check if cost is overdue (has a due date that has passed and is not paid/partial)
      paymentStatus = 'overdue';
    }

    // Update cost payment status - only if it's changed
    if (cost.payment_status !== paymentStatus) {
      await client.cost.update({
        where: { id: cost.id },
        data: { payment_status: paymentStatus }
      });
    }

    return { totalPaid, paymentStatus };
  } catch (error) {
    console.error(`Failed to update payment status for cost ${costId}:`, error);
    throw error;
  }
};

// Cost Payment related IPC handlers
ipcMain.handle('costPayments:create', async (_, paymentData) => {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // Create the cost payment
        const costPayment = await tx.costPayment.create({
          data: {
            ...paymentData,
            cost_id: parseInt(paymentData.cost_id, 10)
          },
          include: {
            cost: {
              include: {
                trip: {
                  select: {
                    id: true,
                    location: true,
                    departure_date: true
                  }
                }
              }
            }
          }
        });

        // Update cost payment status
        const { paymentStatus, totalPaid } = await updateCostPaymentStatus(paymentData.cost_id, tx);
        console.log(`Cost payment created, cost ${paymentData.cost_id} status updated to ${paymentStatus} (paid ${totalPaid})`);

        return { success: true, data: costPayment };
      },
      {
        maxWait: 15000,
        timeout: 15000
      }
    );
  } catch (error) {
    console.error('Failed to create cost payment:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('costPayments:getByCostId', async (_, costId) => {
  try {
    const payments = await prisma.costPayment.findMany({
      where: { cost_id: parseInt(costId, 10) },
      orderBy: { payment_date: 'desc' }
    });
    return { success: true, data: payments };
  } catch (error) {
    console.error(`Failed to get cost payments for cost ID ${costId}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('costPayments:update', async (_, { id, ...paymentData }) => {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // Get the original payment to get the cost_id
        const originalPayment = await tx.costPayment.findUnique({
          where: { id }
        });

        if (!originalPayment) {
          throw new Error(`Cost payment with ID ${id} not found`);
        }

        // Update the payment
        const payment = await tx.costPayment.update({
          where: { id },
          data: paymentData,
          include: {
            cost: {
              include: {
                trip: {
                  select: {
                    id: true,
                    location: true,
                    departure_date: true
                  }
                }
              }
            }
          }
        });

        // Update cost payment status
        const { paymentStatus, totalPaid } = await updateCostPaymentStatus(originalPayment.cost_id, tx);
        console.log(`Cost payment updated, cost ${originalPayment.cost_id} status updated to ${paymentStatus} (paid ${totalPaid})`);

        return { success: true, data: payment };
      },
      {
        maxWait: 15000,
        timeout: 15000
      }
    );
  } catch (error) {
    console.error(`Failed to update cost payment with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('costPayments:delete', async (_, id) => {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // Get the payment to get the cost_id before deletion
        const payment = await tx.costPayment.findUnique({
          where: { id }
        });

        if (!payment) {
          throw new Error(`Cost payment with ID ${id} not found`);
        }

        // Delete the payment
        await tx.costPayment.delete({
          where: { id }
        });

        // Update cost payment status
        const { paymentStatus, totalPaid } = await updateCostPaymentStatus(payment.cost_id, tx);
        console.log(`Cost payment deleted, cost ${payment.cost_id} status updated to ${paymentStatus} (paid ${totalPaid})`);

        return { success: true };
      },
      {
        maxWait: 15000,
        timeout: 15000
      }
    );
  } catch (error) {
    console.error(`Failed to delete cost payment with ID ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// Update costs:getAll to include payment information
ipcMain.handle('costs:getAllWithPayments', async () => {
  try {
    const costs = await prisma.cost.findMany({
      include: {
        trip: {
          select: {
            id: true,
            location: true,
            departure_date: true
          }
        },
        payments: {
          orderBy: {
            payment_date: 'desc'
          }
        }
      },
      orderBy: {
        creation_date: 'desc'
      }
    });

    // Update payment status for all costs based on their current payment history and due dates
    const updatedCosts = [];
    const now = new Date();
    
    for (const cost of costs) {
      try {
        // Calculate total payments
        const totalPaid = cost.payments.reduce((sum, payment) => sum + payment.amount, 0);
        
        // Determine payment status based on payments and due dates
        let paymentStatus = 'pending';
        
        if (totalPaid >= cost.amount) {
          paymentStatus = 'paid';
        } else if (totalPaid > 0) {
          paymentStatus = 'partial';
        } else if (cost.next_due_date && new Date(cost.next_due_date) < now) {
          // Check if cost is overdue (has a due date that has passed and is not paid/partial)
          paymentStatus = 'overdue';
        }

        // Update cost payment status if it's different
        if (cost.payment_status !== paymentStatus) {
          const updatedCost = await prisma.cost.update({
            where: { id: cost.id },
            data: { payment_status: paymentStatus },
            include: {
              trip: {
                select: {
                  id: true,
                  location: true,
                  departure_date: true
                }
              },
              payments: {
                orderBy: {
                  payment_date: 'desc'
                }
              }
            }
          });
          updatedCosts.push(updatedCost);
          console.log(`Cost ${cost.id} status updated from ${cost.payment_status} to ${paymentStatus} (paid ${totalPaid}/${cost.amount})`);
        } else {
          updatedCosts.push(cost);
        }
      } catch (error) {
        console.error(`Failed to update status for cost ${cost.id}:`, error);
        // Include the cost even if status update failed
        updatedCosts.push(cost);
      }
    }

    return { success: true, data: updatedCosts };
  } catch (error) {
    console.error('Failed to get costs with payments:', error);
    return { success: false, error: error.message };
  }
});

// ============================================================================
// SYNC SYSTEM IPC HANDLERS
// ============================================================================

const SyncService = require('../sync/syncService');
const DataSyncService = require('../sync/dataSync');
const syncService = new SyncService();
const dataSyncService = new DataSyncService(syncService.config);

// Test connection to web API
ipcMain.handle('sync:test-connection', async () => {
  return await syncService.testConnection();
});

// Register device with web API
ipcMain.handle('sync:register-device', async () => {
  return await syncService.registerDevice();
});

// Get sync status
ipcMain.handle('sync:get-status', async () => {
  return await syncService.getConnectionStatus();
});

// Set API endpoint
ipcMain.handle('sync:set-endpoint', async (event, endpoint) => {
  syncService.config.setApiEndpoint(endpoint);
  return { success: true };
});

// Health check (unauthenticated)
ipcMain.handle('sync:health-check', async () => {
  return await syncService.healthCheck();
});

// Set API key manually
ipcMain.handle('sync:set-api-key', async (event, apiKey) => {
  return await syncService.setApiKeyManually(apiKey);
});

// Clear stored API key and connection state
ipcMain.handle('sync:clear-config', async () => {
  return await syncService.clearConfig();
});

// Data sync handlers
ipcMain.handle('sync:pull-entity', async (_, entityType) => {
  return await dataSyncService.pullEntity(entityType);
});

ipcMain.handle('sync:push-entity', async (_, entityType) => {
  return await dataSyncService.pushEntity(entityType);
});

ipcMain.handle('sync:sync-entity', async (_, entityType) => {
  return await dataSyncService.syncEntity(entityType);
});

ipcMain.handle('sync:sync-all', async () => {
  return await dataSyncService.syncAll();
});

ipcMain.handle('sync:get-sync-state', async (_, entityType) => {
  return await dataSyncService.getSyncState(entityType);
});

// Full database upload
ipcMain.handle('sync:upload-full-database', async () => {
  return await dataSyncService.uploadFullDatabase();
});


// ============================================================
// Agent (Intermediary) IPC Handlers
// ============================================================

// Get all agents with their linked customers and reservations count
ipcMain.handle('agents:getAll', async () => {
  try {
    const agents = await prisma.agent.findMany({
      where: { deleted_at: null },
      include: {
        reservations: {
          include: {
            trip: true,
            customers: {
              include: {
                customer: true
              }
            }
          }
        },
        customers: {
          include: {
            customer: true
          }
        }
      },
      orderBy: { creation_date: 'desc' }
    });
    return { success: true, data: agents };
  } catch (error) {
    console.error('Failed to get agents:', error);
    return { success: false, error: error.message };
  }
});

// Get agent by ID with full customer and reservation details
ipcMain.handle('agents:getById', async (_, id) => {
  try {
    const agentId = parseInt(id, 10);
    if (isNaN(agentId)) throw new Error(`Invalid agent ID: ${id}`);

    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      include: {
        reservations: {
          include: {
            trip: true,
            customers: {
              include: {
                customer: true
              }
            },
            payments: true
          }
        },
        customers: {
          include: {
            customer: {
              include: {
                reservations: {
                  include: {
                    reservation: {
                      include: {
                        trip: true,
                        payments: true
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });
    return { success: true, data: agent };
  } catch (error) {
    console.error(`Failed to get agent ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// Create new agent
ipcMain.handle('agents:create', async (_, agentData) => {
  try {
    const { customerIds, ...data } = agentData;
    const agent = await prisma.agent.create({
      data: {
        ...data,
        customers: customerIds && customerIds.length > 0 ? {
          create: customerIds.map(cid => ({ customer_id: cid }))
        } : undefined
      },
      include: {
        customers: { include: { customer: true } }
      }
    });
    return { success: true, data: agent };
  } catch (error) {
    console.error('Failed to create agent:', error);
    return { success: false, error: error.message };
  }
});

// Update agent
ipcMain.handle('agents:update', async (_, { id, ...agentData }) => {
  try {
    const { name, phone, email, address, notes } = agentData;
    const data = { name, phone, email, address, notes };
    const agent = await prisma.agent.update({
      where: { id },
      data,
      include: {
        customers: { include: { customer: true } }
      }
    });
    return { success: true, data: agent };
  } catch (error) {
    console.error(`Failed to update agent ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// Delete agent
ipcMain.handle('agents:delete', async (_, id) => {
  try {
    await prisma.agentCustomer.deleteMany({ where: { agent_id: id } });
    await prisma.agent.delete({ where: { id } });
    return { success: true };
  } catch (error) {
    console.error(`Failed to delete agent ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// Add customer to agent
ipcMain.handle('agents:addCustomer', async (_, { agentId, customerId }) => {
  try {
    const link = await prisma.agentCustomer.upsert({
      where: { agent_id_customer_id: { agent_id: agentId, customer_id: customerId } },
      update: {},
      create: { agent_id: agentId, customer_id: customerId }
    });
    return { success: true, data: link };
  } catch (error) {
    console.error('Failed to add customer to agent:', error);
    return { success: false, error: error.message };
  }
});

// Remove customer from agent
ipcMain.handle('agents:removeCustomer', async (_, { agentId, customerId }) => {
  try {
    await prisma.agentCustomer.delete({
      where: { agent_id_customer_id: { agent_id: agentId, customer_id: customerId } }
    });
    return { success: true };
  } catch (error) {
    console.error('Failed to remove customer from agent:', error);
    return { success: false, error: error.message };
  }
});

// Get invoice data for an agent — returns agent info + customers + their reservations/trips
ipcMain.handle('agents:getInvoiceData', async (_, agentId) => {
  try {
    const id = parseInt(agentId, 10);
    if (isNaN(id)) throw new Error(`Invalid agent ID: ${agentId}`);

    const agent = await prisma.agent.findUnique({
      where: { id },
      include: {
        reservations: {
          include: {
            trip: true,
            customers: {
              include: { customer: true }
            },
            payments: true
          }
        },
        customers: {
          include: {
            customer: {
              include: {
                reservations: {
                  include: {
                    reservation: {
                      include: {
                        trip: true,
                        payments: true
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!agent) return { success: false, error: 'Agent not found' };

    const lines = [];
    const processedKeys = new Set();

    // 1. Process customers from reservations linked directly to this agent
    if (agent.reservations && agent.reservations.length > 0) {
      for (const res of agent.reservations) {
        if (!res || res.status === 'canceled') continue;
        const trip = res.trip;
        const custCount = (res.customers || []).length || 1;
        const pricePerCust = (res.adjusted_price || 0) / custCount;

        for (const rc of res.customers || []) {
          const cust = rc.customer;
          if (!cust) continue;
          const key = `res-${res.id}-cust-${cust.id}`;
          if (processedKeys.has(key)) continue;
          processedKeys.add(key);

          lines.push({
            customer_id: cust.id,
            customer_name: `${cust.name} ${cust.surname}`,
            passport_number: cust.passport_number,
            trip_id: trip?.id || null,
            trip_location: trip?.location || 'غير محدد',
            departure_date: trip?.departure_date || null,
            return_date: trip?.return_date || null,
            quantity: 1,
            unit_price: pricePerCust,
            total: pricePerCust,
            reservation_id: res.id,
            payment_status: res.payment_status
          });
        }
      }
    }

    // 2. Legacy fallback for direct AgentCustomer links (if any)
    for (const ac of agent.customers || []) {
      const cust = ac.customer;
      if (!cust) continue;
      
      // Check if this customer is already included
      const alreadyIncluded = lines.some(l => l.customer_id === cust.id);
      if (alreadyIncluded) continue;

      const validReservations = (cust.reservations || [])
        .map(rc => rc.reservation)
        .filter(res => res && res.trip && res.payment_status !== 'canceled')
        .sort((a, b) => new Date(b.trip.departure_date) - new Date(a.trip.departure_date));

      if (validReservations.length > 0) {
        const res = validReservations[0];
        lines.push({
          customer_id: cust.id,
          customer_name: `${cust.name} ${cust.surname}`,
          passport_number: cust.passport_number,
          trip_id: res.trip.id,
          trip_location: res.trip.location,
          departure_date: res.trip.departure_date,
          return_date: res.trip.return_date,
          quantity: 1,
          unit_price: res.adjusted_price || 0,
          total: res.adjusted_price || 0,
          reservation_id: res.id,
          payment_status: res.payment_status
        });
      } else {
        lines.push({
          customer_id: cust.id,
          customer_name: `${cust.name} ${cust.surname}`,
          passport_number: cust.passport_number,
          trip_id: null,
          trip_location: 'غير محدد',
          departure_date: null,
          return_date: null,
          quantity: 1,
          unit_price: 0,
          total: 0,
          reservation_id: null,
          payment_status: null
        });
      }
    }

    return {
      success: true,
      data: {
        agent: {
          id: agent.id,
          name: agent.name,
          phone: agent.phone,
          email: agent.email,
          address: agent.address
        },
        lines,
        subtotal: lines.reduce((s, l) => s + l.total, 0)
      }
    };
  } catch (error) {
    console.error(`Failed to get invoice data for agent ${agentId}:`, error);
    return { success: false, error: error.message };
  }
});

// ============================================================
// Agent Invoice IPC Handlers
// ============================================================

// Get all invoices for a specific agent
ipcMain.handle('agentInvoices:getAllByAgent', async (_, agentId) => {
  try {
    const id = parseInt(agentId, 10);
    if (isNaN(id)) throw new Error(`Invalid agent ID: ${agentId}`);

    const invoices = await prisma.agentInvoice.findMany({
      where: { agent_id: id },
      include: {
        customers: {
          include: {
            customer: true
          }
        }
      },
      orderBy: { creation_date: 'desc' }
    });
    return { success: true, data: invoices };
  } catch (error) {
    console.error(`Failed to get invoices for agent ${agentId}:`, error);
    return { success: false, error: error.message };
  }
});

// Create a new agent invoice
ipcMain.handle('agentInvoices:create', async (_, { agentId, invoiceNumber, discountType, discountValue, notes, customerIds }) => {
  try {
    const parsedAgentId = parseInt(agentId, 10);
    if (isNaN(parsedAgentId)) throw new Error(`Invalid agent ID: ${agentId}`);

    // Check if invoice number is unique
    const existing = await prisma.agentInvoice.findUnique({
      where: { invoice_number: invoiceNumber }
    });
    if (existing) {
      throw new Error(`رقم الفاتورة ${invoiceNumber} مستخدم بالفعل. يرجى اختيار رقم آخر.`);
    }

    const invoice = await prisma.agentInvoice.create({
      data: {
        agent_id: parsedAgentId,
        invoice_number: invoiceNumber,
        discount_type: discountType || 'amount',
        discount_value: parseFloat(discountValue) || 0,
        notes: notes || '',
        customers: customerIds && customerIds.length > 0 ? {
          create: customerIds.map(cid => ({ customer_id: cid }))
        } : undefined
      },
      include: {
        customers: { include: { customer: true } }
      }
    });
    return { success: true, data: invoice };
  } catch (error) {
    console.error('Failed to create agent invoice:', error);
    return { success: false, error: error.message };
  }
});

// Update an agent invoice
ipcMain.handle('agentInvoices:update', async (_, { id, invoiceNumber, discountType, discountValue, notes, customerIds }) => {
  try {
    const invoiceId = parseInt(id, 10);
    if (isNaN(invoiceId)) throw new Error(`Invalid invoice ID: ${id}`);

    // Check if invoice number is unique (and not this one)
    const existing = await prisma.agentInvoice.findFirst({
      where: {
        invoice_number: invoiceNumber,
        NOT: { id: invoiceId }
      }
    });
    if (existing) {
      throw new Error(`رقم الفاتورة ${invoiceNumber} مستخدم بالفعل في فاتورة أخرى.`);
    }

    // Update invoice text fields + recreate customer links in transaction
    const invoice = await prisma.$transaction(async (tx) => {
      // Delete existing links
      await tx.agentInvoiceCustomer.deleteMany({
        where: { invoice_id: invoiceId }
      });

      // Update invoice scalar fields
      await tx.agentInvoice.update({
        where: { id: invoiceId },
        data: {
          invoice_number: invoiceNumber,
          discount_type: discountType || 'amount',
          discount_value: parseFloat(discountValue) || 0,
          notes: notes || ''
        }
      });

      // Recreate customer links
      if (customerIds && customerIds.length > 0) {
        await tx.agentInvoiceCustomer.createMany({
          data: customerIds.map(cid => ({
            invoice_id: invoiceId,
            customer_id: cid
          }))
        });
      }

      // Return the updated invoice with relations
      return await tx.agentInvoice.findUnique({
        where: { id: invoiceId },
        include: {
          customers: { include: { customer: true } }
        }
      });
    });

    return { success: true, data: invoice };
  } catch (error) {
    console.error(`Failed to update agent invoice ${id}:`, error);
    return { success: false, error: error.message };
  }
});
// Update invoice discount specifically
ipcMain.handle('agentInvoices:updateDiscount', async (_, { invoiceId, discountType, discountValue }) => {
  try {
    const id = parseInt(invoiceId, 10);
    if (isNaN(id)) throw new Error(`Invalid invoice ID: ${invoiceId}`);

    await prisma.agentInvoice.update({
      where: { id },
      data: {
        discount_type: discountType || 'amount',
        discount_value: parseFloat(discountValue) || 0
      }
    });

    return { success: true };
  } catch (error) {
    console.error(`Failed to update discount for agent invoice ${invoiceId}:`, error);
    return { success: false, error: error.message };
  }
});

// Delete an agent invoice
ipcMain.handle('agentInvoices:delete', async (_, id) => {
  try {
    const invoiceId = parseInt(id, 10);
    if (isNaN(invoiceId)) throw new Error(`Invalid invoice ID: ${id}`);

    await prisma.agentInvoiceCustomer.deleteMany({ where: { invoice_id: invoiceId } });
    await prisma.agentInvoice.delete({ where: { id: invoiceId } });
    return { success: true };
  } catch (error) {
    console.error(`Failed to delete agent invoice ${id}:`, error);
    return { success: false, error: error.message };
  }
});

// Get print data for a specific agent invoice
ipcMain.handle('agentInvoices:getPrintData', async (_, invoiceId) => {
  try {
    const id = parseInt(invoiceId, 10);
    if (isNaN(id)) throw new Error(`Invalid invoice ID: ${invoiceId}`);

    const invoice = await prisma.agentInvoice.findUnique({
      where: { id },
      include: {
        agent: true,
        customers: {
          include: {
            customer: {
              include: {
                reservations: {
                  include: {
                    reservation: {
                      include: {
                        trip: true,
                        payments: true
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!invoice) return { success: false, error: 'Invoice not found' };

    // Build invoice lines: ONE line per linked customer in this invoice
    // Forced rebuild comment!
    const lines = [];
    for (const ic of invoice.customers) {
      const cust = ic.customer;

      // Get valid reservations: exclude cancelled, filter by invoice agent, sort by departure date descending
      const validReservations = (cust.reservations || [])
        .map(rc => rc.reservation)
        .filter(res => res && res.trip && res.payment_status !== 'canceled' && res.agent_id === invoice.agent_id)
        .sort((a, b) => new Date(b.trip.departure_date) - new Date(a.trip.departure_date));

      if (validReservations.length > 0) {
        for (const res of validReservations) {
          lines.push({
            customer_id: cust.id,
            customer_name: `${cust.name} ${cust.surname}`,
            passport_number: cust.passport_number,
            trip_id: res.trip.id,
            trip_location: res.trip.location,
            trip_price: res.trip.price || 0,
            departure_date: res.trip.departure_date,
            return_date: res.trip.return_date,
            quantity: 1,
            unit_price: res.adjusted_price || 0,
            total: res.adjusted_price || 0,
            reservation_id: res.id,
            payment_status: res.payment_status
          });
        }
      } else {
        lines.push({
          customer_id: cust.id,
          customer_name: `${cust.name} ${cust.surname}`,
          passport_number: cust.passport_number,
          trip_id: null,
          trip_location: 'غير محدد',
          trip_price: 0,
          departure_date: null,
          return_date: null,
          quantity: 1,
          unit_price: 0,
          total: 0,
          reservation_id: null,
          payment_status: null
        });
      }
    }

    return {
      success: true,
      data: {
        id: invoice.id,
        invoice_number: invoice.invoice_number,
        discount_type: invoice.discount_type,
        discount_value: invoice.discount_value,
        notes: invoice.notes,
        creation_date: invoice.creation_date,
        agent: invoice.agent,
        lines,
        subtotal: lines.reduce((s, l) => s + l.total, 0)
      }
    };
  } catch (error) {
    console.error(`Failed to get print data for agent invoice ${invoiceId}:`, error);
    return { success: false, error: error.message };
  }
});

// Clean up Prisma when the app is quitting
process.on('exit', () => {
  prisma.$disconnect();
});

module.exports = { prisma }; 