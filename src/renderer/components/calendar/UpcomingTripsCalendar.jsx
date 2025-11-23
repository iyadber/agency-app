import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '../../contexts/NavigationContext';
import Calendar from 'react-calendar';
import 'react-calendar/dist/Calendar.css';
import './calendar-styles.css';

const UpcomingTripsCalendar = ({ tripsData = [] }) => {
  const { t } = useTranslation();
  const { push } = useNavigation();
  const [date, setDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTrips, setSelectedTrips] = useState([]);
  
  // Filter for only active and upcoming trips
  const activeTrips = useMemo(() => {
    if (!tripsData || !Array.isArray(tripsData)) return [];
    
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    
    return tripsData.filter(trip => {
      const departureDate = new Date(trip.departure_date);
      return trip.status === 'active' && departureDate >= now;
    }).sort((a, b) => new Date(a.departure_date) - new Date(b.departure_date));
  }, [tripsData]);
  
  // Create a map of dates to trips for easy lookup
  const tripsByDate = useMemo(() => {
    const map = new Map();
    
    activeTrips.forEach(trip => {
      const departureDate = new Date(trip.departure_date);
      const key = departureDate.toISOString().split('T')[0];
      
      if (map.has(key)) {
        map.get(key).push(trip);
      } else {
        map.set(key, [trip]);
      }
    });
    
    return map;
  }, [activeTrips]);
  
  // Update selected trips when a date is clicked
  useEffect(() => {
    if (!selectedDate) {
      setSelectedTrips([]);
      return;
    }
    
    const dateKey = selectedDate.toISOString().split('T')[0];
    const trips = tripsByDate.get(dateKey) || [];
    setSelectedTrips(trips);
  }, [selectedDate, tripsByDate]);
  
  // Handle date change in calendar
  const handleDateChange = (value) => {
    setDate(value);
    setSelectedDate(value);
  };
  
  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };
  
  // Function to handle trip click
  const handleTripClick = (tripId) => {
    push('/trips', { state: { selectedTripId: tripId } });
  };
  
  // Custom tile content to show trip counts on dates
  const tileContent = ({ date, view }) => {
    if (view !== 'month') return null;
    
    const dateKey = date.toISOString().split('T')[0];
    const trips = tripsByDate.get(dateKey);
    
    if (!trips || trips.length === 0) return null;
    
    return (
      <div className="flex justify-center items-center">
        <span className="bg-blue-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center mt-1">
          {trips.length}
        </span>
      </div>
    );
  };
  
  // Custom styling for tiles
  const tileClassName = ({ date, view }) => {
    if (view !== 'month') return '';
    
    const dateKey = date.toISOString().split('T')[0];
    const trips = tripsByDate.get(dateKey);
    
    return trips && trips.length > 0 ? 'has-trips' : '';
  };
  
  return (
    <div className="space-y-4">
      <div className="calendar-container">
        <Calendar
          onChange={handleDateChange}
          value={date}
          tileContent={tileContent}
          tileClassName={tileClassName}
          className="rounded-lg shadow-sm w-full"
        />
      </div>
      
      {selectedTrips.length > 0 ? (
        <div className="calendar-trip-details mt-4">
          <h3 className="text-lg font-medium mb-3 text-gray-700 dark:text-gray-300">
            {t('home.tripsOnDate', { date: selectedDate.toLocaleDateString() })}
          </h3>
          <div className="space-y-2">
            {selectedTrips.map((trip) => (
              <div 
                key={trip.id} 
                className="trip-card cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                onClick={() => handleTripClick(trip.id)}
              >
                <div className="flex justify-between items-center">
                  <h4 className="text-md font-medium text-gray-800 dark:text-white">
                    {trip.location}
                  </h4>
                  <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full 
                    ${trip.available_seats > 0 ? 
                      'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' : 
                      'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'}`}
                  >
                    {trip.available_seats > 0 ? 
                      `${trip.available_seats} ${t('trip.available')}` : 
                      t('trip.noSeats')}
                  </span>
                </div>
                <div className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                  <div>{t('trip.departureDate')}: {formatDate(trip.departure_date)}</div>
                  {trip.return_date && <div>{t('trip.returnDate')}: {formatDate(trip.return_date)}</div>}
                  <div>{t('trip.bookedSeats')}: {trip.passenger_count - trip.available_seats}/{trip.passenger_count}</div>
                </div>
                <div className="mt-2 text-xs text-blue-600 dark:text-blue-400">
                  {t('trip.viewDetails')} →
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : selectedDate ? (
        <div className="text-center py-4 text-gray-500 dark:text-gray-400">
          {t('home.noTripsOnDate', { date: selectedDate.toLocaleDateString() })}
        </div>
      ) : null}
    </div>
  );
};

export default UpcomingTripsCalendar; 