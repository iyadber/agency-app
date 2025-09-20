const axios = require('axios');
const { prisma } = require('../database/databaseManager');

class DataSyncService {
  constructor(syncConfig) {
    this.config = syncConfig;
  }

  // Pull changes from server for a specific entity
  async pullEntity(entityType) {
    try {
      const settings = await this.config.getSyncSettings();
      if (!settings.isConfigured) {
        throw new Error('Sync not configured');
      }

      // Get last sync timestamp
      const syncState = await this.getSyncState(entityType);
      const since = syncState?.last_pulled_at || new Date('1970-01-01');

      console.log(`Pulling ${entityType} changes since ${since.toISOString()}`);

      // Request changes from server
      const response = await axios.get(`${settings.apiEndpoint}/sync/${entityType}`, {
        headers: {
          'Authorization': `Bearer ${settings.apiKey}`,
          'Content-Type': 'application/json'
        },
        params: {
          since: since.toISOString(),
          deviceId: settings.deviceId
        },
        timeout: 30000
      });

      const { data: changes, sync_token } = response.data;
      
      if (!changes || changes.length === 0) {
        console.log(`No new ${entityType} changes from server`);
        return { success: true, applied: 0, conflicts: 0 };
      }

      // Apply changes locally
      const result = await this.applyChanges(entityType, changes);
      
      // Update sync state
      await this.updateSyncState(entityType, {
        last_pulled_at: new Date(),
        last_sync_token: sync_token
      });

      console.log(`Pull ${entityType}: applied ${result.applied}, conflicts ${result.conflicts}`);
      return { success: true, ...result };

    } catch (error) {
      console.error(`Failed to pull ${entityType}:`, error);
      return { 
        success: false, 
        error: error.response?.data?.error || error.message 
      };
    }
  }

  // Push local changes to server for a specific entity
  async pushEntity(entityType) {
    try {
      const settings = await this.config.getSyncSettings();
      if (!settings.isConfigured) {
        throw new Error('Sync not configured');
      }

      // Get changes to push
      const syncState = await this.getSyncState(entityType);
      const since = syncState?.last_pushed_at || new Date('1970-01-01');
      
      const changes = await this.getLocalChanges(entityType, since);
      
      if (changes.length === 0) {
        console.log(`No local ${entityType} changes to push`);
        return { success: true, pushed: 0, conflicts: 0 };
      }

      console.log(`Pushing ${changes.length} ${entityType} changes to server`);

      // Send changes to server
      const response = await axios.post(`${settings.apiEndpoint}/sync/${entityType}`, {
        deviceId: settings.deviceId,
        changes: changes,
        last_sync_token: syncState?.last_sync_token
      }, {
        headers: {
          'Authorization': `Bearer ${settings.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });

      const { accepted, conflicts, sync_token } = response.data;

      // Update sync state
      await this.updateSyncState(entityType, {
        last_pushed_at: new Date(),
        last_sync_token: sync_token
      });

      console.log(`Push ${entityType}: accepted ${accepted}, conflicts ${conflicts?.length || 0}`);
      return { 
        success: true, 
        pushed: accepted, 
        conflicts: conflicts?.length || 0 
      };

    } catch (error) {
      console.error(`Failed to push ${entityType}:`, error);
      return { 
        success: false, 
        error: error.response?.data?.error || error.message 
      };
    }
  }

  // Sync both directions for an entity
  async syncEntity(entityType) {
    try {
      // First pull changes from server
      const pullResult = await this.pullEntity(entityType);
      if (!pullResult.success) {
        return pullResult;
      }

      // Then push local changes
      const pushResult = await this.pushEntity(entityType);
      if (!pushResult.success) {
        return pushResult;
      }

      return {
        success: true,
        pulled: pullResult.applied || 0,
        pushed: pushResult.pushed || 0,
        conflicts: (pullResult.conflicts || 0) + (pushResult.conflicts || 0)
      };

    } catch (error) {
      console.error(`Failed to sync ${entityType}:`, error);
      return { success: false, error: error.message };
    }
  }

  // Apply incoming changes with conflict resolution
  async applyChanges(entityType, changes) {
    let applied = 0;
    let conflicts = 0;

    await prisma.$transaction(async (tx) => {
      for (const change of changes) {
        try {
          if (entityType === 'customers') {
            const result = await this.applyCustomerChange(tx, change);
            if (result.applied) applied++;
            if (result.conflict) conflicts++;
          }
          // Add other entity types here as needed
        } catch (error) {
          console.error(`Failed to apply change for ${entityType}:`, error);
          conflicts++;
        }
      }
    });

    return { applied, conflicts };
  }

  // Apply a single customer change
  async applyCustomerChange(tx, change) {
    const { id, operation, data, updated_at, deleted_at } = change;
    
    try {
      if (operation === 'delete') {
        // Soft delete
        await tx.customer.update({
          where: { id },
          data: { deleted_at: new Date(deleted_at) }
        });
        return { applied: true, conflict: false };
      }

      // Check if record exists locally
      const existing = await tx.customer.findUnique({ where: { id } });
      
      if (!existing) {
        // New record - create it
        await tx.customer.create({
          data: {
            ...data,
            id, // Use server ID
            updated_at: new Date(updated_at),
            deleted_at: deleted_at ? new Date(deleted_at) : null
          }
        });
        return { applied: true, conflict: false };
      }

      // Check for conflicts (server timestamp vs local timestamp)
      const serverTime = new Date(updated_at);
      const localTime = existing.updated_at ? new Date(existing.updated_at) : new Date(0);
      
      if (serverTime <= localTime) {
        // Local is newer - conflict (server wins for now)
        console.log(`Conflict detected for customer ${id}: server=${serverTime.toISOString()}, local=${localTime.toISOString()}`);
      }

      // Apply server changes (last-write-wins with server preference)
      await tx.customer.update({
        where: { id },
        data: {
          ...data,
          updated_at: serverTime,
          deleted_at: deleted_at ? new Date(deleted_at) : null
        }
      });

      return { 
        applied: true, 
        conflict: serverTime <= localTime 
      };

    } catch (error) {
      console.error(`Error applying customer change ${id}:`, error);
      return { applied: false, conflict: true };
    }
  }

  // Get local changes to push to server
  async getLocalChanges(entityType, since) {
    try {
      if (entityType === 'customers') {
        const customers = await prisma.customer.findMany({
          where: {
            OR: [
              { updated_at: { gt: since } },
              { deleted_at: { gt: since } }
            ]
          },
          orderBy: { updated_at: 'asc' }
        });

        return customers.map(customer => ({
          id: customer.id,
          operation: customer.deleted_at ? 'delete' : (customer.creation_date > since ? 'create' : 'update'),
          data: customer.deleted_at ? null : {
            name: customer.name,
            surname: customer.surname,
            passport_number: customer.passport_number,
            phone_number: customer.phone_number,
            email: customer.email,
            // Note: image_path is local-only, don't sync
            creation_date: customer.creation_date
          },
          updated_at: customer.updated_at,
          deleted_at: customer.deleted_at
        }));
      }

      return [];
    } catch (error) {
      console.error(`Failed to get local changes for ${entityType}:`, error);
      return [];
    }
  }

  // Get or create sync state for an entity
  async getSyncState(entityType) {
    try {
      let syncState = await prisma.syncState.findUnique({
        where: { entity_type: entityType }
      });

      if (!syncState) {
        syncState = await prisma.syncState.create({
          data: { entity_type: entityType }
        });
      }

      return syncState;
    } catch (error) {
      console.error(`Failed to get sync state for ${entityType}:`, error);
      return null;
    }
  }

  // Update sync state
  async updateSyncState(entityType, updates) {
    try {
      await prisma.syncState.upsert({
        where: { entity_type: entityType },
        update: updates,
        create: {
          entity_type: entityType,
          ...updates
        }
      });
    } catch (error) {
      console.error(`Failed to update sync state for ${entityType}:`, error);
    }
  }

  // Sync all entities
  async syncAll() {
    const entities = ['customers']; // Add more entities as needed
    const results = {};

    for (const entity of entities) {
      console.log(`Syncing ${entity}...`);
      results[entity] = await this.syncEntity(entity);
    }

    return {
      success: Object.values(results).every(r => r.success),
      results
    };
  }

  // Upload full database to server (for initial sync of existing data)
  async uploadFullDatabase() {
    try {
      const settings = await this.config.getSyncSettings();
      if (!settings.isConfigured) {
        throw new Error('Sync not configured');
      }

      console.log('Starting full database upload...');

      const results = {};
      const entities = ['customers', 'trips', 'reservations', 'payments', 'costs'];

      for (const entity of entities) {
        try {
          console.log(`Uploading all ${entity}...`);
          
          // Get all records for this entity (including soft-deleted ones)
          const allRecords = await this.getAllRecords(entity);
          
          if (allRecords.length === 0) {
            results[entity] = { uploaded: 0, success: true };
            continue;
          }

          // Send all records to server
          const response = await axios.post(`${settings.apiEndpoint}/sync/${entity}/bulk-upload`, {
            deviceId: settings.deviceId,
            records: allRecords,
            timestamp: new Date().toISOString()
          }, {
            headers: {
              'Authorization': `Bearer ${settings.apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 60000 // 1 minute timeout for large uploads
          });

          if (response.data.success) {
            results[entity] = { 
              uploaded: allRecords.length, 
              success: true,
              conflicts: response.data.conflicts || 0
            };
            
            // Update sync state to mark this entity as fully synced
            await this.updateSyncState(entity, {
              last_pulled_at: new Date(),
              last_pushed_at: new Date()
            });
            
            console.log(`✅ Uploaded ${allRecords.length} ${entity} records`);
          } else {
            throw new Error(response.data.error || 'Upload failed');
          }

        } catch (error) {
          console.error(`Failed to upload ${entity}:`, error);
          results[entity] = { 
            success: false, 
            error: error.message,
            uploaded: 0
          };
        }
      }

      const totalUploaded = Object.values(results)
        .filter(r => r.success)
        .reduce((sum, r) => sum + r.uploaded, 0);

      return {
        success: true,
        message: `Full upload completed: ${totalUploaded} records uploaded`,
        results
      };

    } catch (error) {
      console.error('Full database upload failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Get all records for an entity (including ones without updated_at)
  async getAllRecords(entityType) {
    switch (entityType) {
      case 'customers':
        return await prisma.customer.findMany({
          select: {
            id: true,
            name: true,
            surname: true,
            passport_number: true,
            phone_number: true,
            email: true,
            image_path: true,
            creation_date: true,
            updated_at: true,
            deleted_at: true
          }
        });

      case 'trips':
        return await prisma.trip.findMany({
          select: {
            id: true,
            location: true,
            departure_date: true,
            return_date: true,
            price: true,
            passenger_count: true,
            available_seats: true,
            photo_path: true,
            description: true,
            status: true,
            season: true,
            creation_date: true,
            food_options: true,
            room_types: true,
            updated_at: true,
            deleted_at: true
          }
        });

      case 'reservations':
        return await prisma.reservation.findMany({
          select: {
            id: true,
            trip_id: true,
            reservation_date: true,
            adjusted_price: true,
            payment_type: true,
            payment_status: true,
            status: true,
            notes: true,
            food_option: true,
            initial_payment: true,
            retail_payment_amount: true,
            retail_payment_start_date: true,
            room_type: true,
            updated_at: true,
            deleted_at: true,
            customers: {
              select: {
                customer_id: true
              }
            }
          }
        });

      case 'payments':
        return await prisma.payment.findMany({
          select: {
            id: true,
            reservation_id: true,
            amount: true,
            payment_method: true,
            payment_date: true,
            reference_number: true,
            recipe_number: true,
            notes: true,
            verification_status: true,
            scheduled_payment_id: true,
            updated_at: true,
            deleted_at: true
          }
        });

      case 'costs':
        return await prisma.cost.findMany({
          select: {
            id: true,
            category: true,
            amount: true,
            vendor_supplier: true,
            invoice_number: true,
            transaction_date: true,
            payment_method: true,
            payment_status: true,
            description: true,
            notes: true,
            receipt_file_path: true,
            trip_id: true,
            is_recurring: true,
            recurring_frequency: true,
            next_due_date: true,
            budget_category: true,
            is_tax_deductible: true,
            approval_status: true,
            approved_by: true,
            creation_date: true,
            updated_at: true,
            deleted_at: true
          }
        });

      default:
        return [];
    }
  }
}

module.exports = DataSyncService;
