import React from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { useTranslation } from 'react-i18next';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

const RecentReservationsChart = ({ data = [] }) => {
  const { t } = useTranslation();

  // If no data is provided, return a loading/empty state
  if (!data || data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-gray-400">
        {t('common.noData')}
      </div>
    );
  }

  // Group reservations by date
  const groupedReservations = data.reduce((acc, reservation) => {
    const date = new Date(reservation.reservation_date).toLocaleDateString();
    acc[date] = (acc[date] || 0) + 1;
    return acc;
  }, {});

  // Sort dates and get last 7 days with data
  const sortedDates = Object.keys(groupedReservations).sort();
  const recentDates = sortedDates.slice(-7);
  
  // Prepare chart data
  const chartData = {
    labels: recentDates,
    datasets: [
      {
        label: t('home.reservationsPerDay'),
        data: recentDates.map(date => groupedReservations[date]),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.5)',
        tension: 0.3,
        fill: true,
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
        text: t('home.recentReservations'),
      },
      tooltip: {
        mode: 'index',
        intersect: false,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          precision: 0, // Only show whole numbers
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

  return <Line data={chartData} options={options} />;
};

export default RecentReservationsChart; 