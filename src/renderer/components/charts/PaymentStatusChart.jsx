import React from 'react';
import { Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend
} from 'chart.js';
import { useTranslation } from 'react-i18next';

// Register Chart.js components
ChartJS.register(
  ArcElement,
  Tooltip,
  Legend
);

const PaymentStatusChart = ({ data = [] }) => {
  const { t } = useTranslation();

  // If no data is provided, return a loading/empty state
  if (!data || data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-gray-400">
        {t('common.noData')}
      </div>
    );
  }

  // Count reservations by payment status
  const statusCounts = data.reduce((acc, reservation) => {
    const status = reservation.payment_status || 'pending';
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {});

  // Define status labels and colors
  const statusLabels = {
    'completed': t('payment.statusPaid'),
    'partial': t('payment.statusPartial'),
    'pending': t('payment.statusPending')
  };

  const statusColors = {
    'completed': 'rgba(52, 211, 153, 0.8)',
    'partial': 'rgba(245, 158, 11, 0.8)',
    'pending': 'rgba(239, 68, 68, 0.8)'
  };

  const statusBorderColors = {
    'completed': 'rgb(16, 185, 129)',
    'partial': 'rgb(217, 119, 6)',
    'pending': 'rgb(220, 38, 38)'
  };

  // Get all possible statuses
  const allStatuses = ['completed', 'partial', 'pending'];

  // Prepare chart data
  const chartData = {
    labels: allStatuses.map(status => statusLabels[status] || status),
    datasets: [
      {
        data: allStatuses.map(status => statusCounts[status] || 0),
        backgroundColor: allStatuses.map(status => statusColors[status] || 'rgba(156, 163, 175, 0.8)'),
        borderColor: allStatuses.map(status => statusBorderColors[status] || 'rgb(156, 163, 175)'),
        borderWidth: 1,
        hoverOffset: 4
      },
    ],
  };

  // Chart options
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: (window.document.documentElement.classList.contains('dark')) ? '#e5e7eb' : '#4b5563',
          padding: 15
        }
      },
      // Fix the options title
      title: {
        display: false,
        text: t('home.paymentStatus'),
      },
      tooltip: {
        callbacks: {
          label: function(context) {
            const label = context.label || '';
            const value = context.raw;
            const total = context.dataset.data.reduce((acc, val) => acc + val, 0);
            const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
            return `${label}: ${value} (${percentage}%)`;
          }
        }
      }
    },
    cutout: '60%'
  };

  // Calculate total reservations
  const totalReservations = Object.values(statusCounts).reduce((acc, count) => acc + count, 0);

  return (
    <div className="relative">
      <Doughnut data={chartData} options={options} />
      {totalReservations > 0 && (
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
          <div className="text-2xl font-bold text-gray-800 dark:text-white">{totalReservations}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400">{t('reservation.total')}</div>
        </div>
      )}
    </div>
  );
};

export default PaymentStatusChart; 