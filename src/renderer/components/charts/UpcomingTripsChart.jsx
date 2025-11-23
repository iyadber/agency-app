import React from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { useTranslation } from 'react-i18next';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

const UpcomingTripsChart = ({ data = [] }) => {
  const { t } = useTranslation();

  // If no data is provided, return a loading/empty state
  if (!data || data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-gray-400">
        {t('common.noData')}
      </div>
    );
  }

  // Filter upcoming trips (trips that haven't departed yet)
  const now = new Date();
  const upcomingTrips = data
    .filter(trip => new Date(trip.departure_date) > now)
    .sort((a, b) => new Date(a.departure_date) - new Date(b.departure_date))
    .slice(0, 5); // Get only the next 5 trips

  // If no upcoming trips, return message
  if (upcomingTrips.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-gray-400">
        {t('trip.noUpcomingTrips')}
      </div>
    );
  }

  // Format dates for display
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  // Calculate occupancy rate for each trip
  const labels = upcomingTrips.map(trip => formatDate(trip.departure_date));
  const occupancyRates = upcomingTrips.map(trip => {
    const bookedSeats = trip.passenger_count - trip.available_seats;
    return (bookedSeats / trip.passenger_count) * 100;
  });

  // Prepare chart data
  const chartData = {
    labels,
    datasets: [
      {
        label: t('trip.occupancyRate'),
        data: occupancyRates,
        backgroundColor: 'rgba(75, 192, 192, 0.6)',
        borderColor: 'rgb(75, 192, 192)',
        borderWidth: 1,
      },
    ],
  };

  // Chart options
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          color: (window.document.documentElement.classList.contains('dark')) ? '#e5e7eb' : '#4b5563'
        }
      },
      title: {
        display: false,
        text: t('home.upcomingTrips'),
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
        title: {
          display: true,
          text: '%',
          color: (window.document.documentElement.classList.contains('dark')) ? '#e5e7eb' : '#4b5563'
        },
        ticks: {
          callback: function(value) {
            return value + '%';
          },
          color: (window.document.documentElement.classList.contains('dark')) ? '#e5e7eb' : '#4b5563'
        },
        grid: {
          color: (window.document.documentElement.classList.contains('dark')) ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'
        }
      },
      x: {
        ticks: {
          color: (window.document.documentElement.classList.contains('dark')) ? '#e5e7eb' : '#4b5563'
        },
        grid: {
          color: (window.document.documentElement.classList.contains('dark')) ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'
        }
      }
    },
  };

  return <Bar data={chartData} options={options} />;
};

export default UpcomingTripsChart; 