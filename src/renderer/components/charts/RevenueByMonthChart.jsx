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

const RevenueByMonthChart = ({ data = [] }) => {
  const { t } = useTranslation();

  // If no data is provided, return a loading/empty state
  if (!data || data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-gray-400">
        {t('common.noData')}
      </div>
    );
  }

  // Group payments by month
  const revenueByMonth = data.reduce((acc, payment) => {
    const date = new Date(payment.payment_date);
    const monthYear = `${date.toLocaleString('default', { month: 'short' })} ${date.getFullYear()}`;
    
    if (!acc[monthYear]) {
      acc[monthYear] = 0;
    }
    
    acc[monthYear] += payment.amount;
    return acc;
  }, {});

  // Sort months chronologically
  const sortMonthYear = (a, b) => {
    const [monthA, yearA] = a.split(' ');
    const [monthB, yearB] = b.split(' ');
    
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    if (yearA !== yearB) {
      return parseInt(yearA) - parseInt(yearB);
    }
    
    return months.indexOf(monthA) - months.indexOf(monthB);
  };
  
  const sortedMonths = Object.keys(revenueByMonth).sort(sortMonthYear);
  const mostRecent = sortedMonths.slice(-6); // Get the last 6 months

  // Format currency
  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'DZD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  // Prepare chart data
  const chartData = {
    labels: mostRecent,
    datasets: [
      {
        label: t('home.revenue'),
        data: mostRecent.map(month => revenueByMonth[month]),
        backgroundColor: 'rgba(52, 211, 153, 0.6)',
        borderColor: 'rgb(52, 211, 153)',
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
        text: t('home.revenueByMonth'),
      },
      tooltip: {
        callbacks: {
          label: function(context) {
            return formatCurrency(context.parsed.y);
          }
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: function(value) {
            return formatCurrency(value);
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

export default RevenueByMonthChart; 