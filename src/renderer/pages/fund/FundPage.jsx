import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../contexts/NotificationContext';
import { formatCurrencySync, formatDateSync } from '../../utils/formatters';
import SeasonSelector from '../../components/forms/SeasonSelector';
import { getCurrentHijriYear } from '../../utils/hijriYear';

const FundPage = () => {
  const { t } = useTranslation();
  const { success, error: showError } = useNotification();
  
  const [fundData, setFundData] = useState({
    totalRevenue: 0,
    totalExpenses: 0,
    netFund: 0,
    revenueByMonth: {},
    expensesByMonth: {},
    netFundByMonth: {},
    recentRevenue: [],
    recentExpenses: [],
    fundGrowth: 0,
    profitMargin: 0,
    // Fund breakdown analysis data
    fundSources: {
      byPaymentMethod: {},
      byTrip: {},
      byCustomer: {}
    },
    fundAllocation: {
      reserveFund: 0,
      emergencyFund: 0,
      operationalFund: 0,
      investmentPotential: 0
    },
    expenseBreakdown: {
      byCategory: {},
      byVendor: {}
    },
    sustainabilityMetrics: {
      monthlyBurnRate: 0,
      fundsSufficiency: 0,
      riskLevel: 'low'
    },
    // Fund alerts and notifications
    alerts: {
      lowBalance: null,
      milestones: [],
      allocationSuggestions: [],
      investmentOpportunities: []
    },
    // Fund performance metrics and KPIs
    performanceMetrics: {
      kpis: {
        roi: 0,
        fundEfficiency: 0,
        growthRate: 0,
        liquidityRatio: 0,
        fundTurnover: 0,
        performanceScore: 0
      },
      trends: {
        revenueGrowth: [],
        profitabilityTrend: [],
        fundUtilization: []
      },
      benchmarks: {
        industryAvgROI: 12,
        industryAvgProfitMargin: 20,
        industryAvgGrowthRate: 8
      },
      rankings: {
        overall: 'good',
        growth: 'excellent',
        profitability: 'good',
        efficiency: 'average'
      }
    },
    // Fund utilization recommendations
    utilizationRecommendations: {
      strategic: [],
      tactical: [],
      seasonal: [],
      riskManagement: [],
      growthOpportunities: []
    },
    // Cash flow forecasting
    cashFlowForecast: {
      projections: [],
      scenarios: {
        conservative: [],
        realistic: [],
        optimistic: []
      },
      insights: {
        fundTrend: 'stable',
        riskPeriods: [],
        opportunities: [],
        recommendations: []
      },
      assumptions: {
        revenueGrowth: 0,
        costInflation: 0,
        seasonalityFactor: 1,
        marketConditions: 'stable'
      }
    }
  });
  const [isLoading, setIsLoading] = useState(true);
  const [dateRange, setDateRange] = useState('all');
  const [seasonFilter, setSeasonFilter] = useState({
    start: 'all',
    end: 'all'
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchFundData();
  }, [dateRange, seasonFilter, searchTerm]);

  const fetchFundData = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Fetch all payments (revenue)
      const paymentsResponse = await window.api.payments.getAll();
      if (!paymentsResponse.success) {
        throw new Error(paymentsResponse.error);
      }

      // Fetch all costs (expenses)
      const costsResponse = await window.api.costs.getAllWithPayments();
      if (!costsResponse.success) {
        throw new Error(costsResponse.error);
      }

      const payments = paymentsResponse.data || [];
      const costs = costsResponse.data || [];

      // Apply filtering to payments (revenue)
      let filteredPayments = payments;
      
      // Apply season filtering to payments
      if (seasonFilter.start !== 'all' || seasonFilter.end !== 'all') {
        filteredPayments = filteredPayments.filter(payment => 
          isSeasonInRange(payment.reservation?.trip?.season)
        );
      }

      // Apply search filtering to payments
      if (searchTerm) {
        filteredPayments = filteredPayments.filter(payment => {
          const searchFields = [
            payment.reservation?.customers?.[0]?.customer?.name,
            payment.reservation?.customers?.[0]?.customer?.surname,
            payment.reservation?.trip?.location,
            payment.payment_method,
            payment.reference_number
          ].filter(Boolean).join(' ').toLowerCase();
          
          return searchFields.includes(searchTerm.toLowerCase()) ||
                 String(payment.id).includes(searchTerm);
        });
      }

      // Apply filtering to costs (expenses)
      let filteredCosts = costs;
      
      // Apply season filtering to costs (only for trip-related costs)
      if (seasonFilter.start !== 'all' || seasonFilter.end !== 'all') {
        filteredCosts = filteredCosts.filter(cost => 
          !cost.trip_id || isSeasonInRange(cost.trip?.season)
        );
      }

      // Apply search filtering to costs
      if (searchTerm) {
        filteredCosts = filteredCosts.filter(cost => {
          const searchFields = [
            cost.description,
            cost.vendor_supplier,
            cost.category,
            cost.invoice_number,
            cost.trip?.location
          ].filter(Boolean).join(' ').toLowerCase();
          
          return searchFields.includes(searchTerm.toLowerCase()) ||
                 String(cost.id).includes(searchTerm);
        });
      }

      // Filter verified payments only (exclude rejected payments)
      const verifiedPayments = filteredPayments.filter(payment => 
        payment.verification_status === 'verified'
      );

      // Calculate totals
      const totalRevenue = verifiedPayments.reduce((sum, payment) => sum + payment.amount, 0);
      const totalExpenses = filteredCosts.reduce((sum, cost) => {
        // Calculate paid amount for each cost
        const paidAmount = cost.payments ? cost.payments.reduce((paid, payment) => paid + payment.amount, 0) : 0;
        return sum + paidAmount;
      }, 0);
      const netFund = totalRevenue - totalExpenses;

      // Calculate fund growth (compare to previous period)
      const currentDate = new Date();
      const previousMonthStart = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
      
      const currentMonthRevenue = verifiedPayments
        .filter(payment => new Date(payment.payment_date) >= previousMonthStart)
        .reduce((sum, payment) => sum + payment.amount, 0);
      
      const previousRevenue = totalRevenue - currentMonthRevenue;
      const fundGrowth = previousRevenue > 0 ? ((currentMonthRevenue - previousRevenue) / previousRevenue) * 100 : 0;

      // Calculate profit margin
      const profitMargin = totalRevenue > 0 ? ((totalRevenue - totalExpenses) / totalRevenue) * 100 : 0;

      // Group by month for charts
      const revenueByMonth = {};
      const expensesByMonth = {};
      const netFundByMonth = {};

      verifiedPayments.forEach(payment => {
        const monthKey = new Date(payment.payment_date).toISOString().slice(0, 7); // YYYY-MM
        revenueByMonth[monthKey] = (revenueByMonth[monthKey] || 0) + payment.amount;
      });

      filteredCosts.forEach(cost => {
        if (cost.payments) {
          cost.payments.forEach(payment => {
            const monthKey = new Date(payment.payment_date).toISOString().slice(0, 7);
            expensesByMonth[monthKey] = (expensesByMonth[monthKey] || 0) + payment.amount;
          });
        }
      });

      // Calculate net fund by month
      const allMonths = [...new Set([...Object.keys(revenueByMonth), ...Object.keys(expensesByMonth)])];
      allMonths.forEach(month => {
        netFundByMonth[month] = (revenueByMonth[month] || 0) - (expensesByMonth[month] || 0);
      });

      // Get recent transactions
      const recentRevenue = verifiedPayments
        .sort((a, b) => new Date(b.payment_date) - new Date(a.payment_date))
        .slice(0, 5);

      const recentExpensesList = [];
      filteredCosts.forEach(cost => {
        if (cost.payments) {
          cost.payments.forEach(payment => {
            recentExpensesList.push({
              ...payment,
              costCategory: cost.category,
              costDescription: cost.description,
              vendorSupplier: cost.vendor_supplier
            });
          });
        }
      });
      
      const recentExpenses = recentExpensesList
        .sort((a, b) => new Date(b.payment_date) - new Date(a.payment_date))
        .slice(0, 5);

      // Calculate fund breakdown analysis
      const fundSources = {
        byPaymentMethod: {},
        byTrip: {},
        byCustomer: {}
      };

      // Group revenue by payment method
      verifiedPayments.forEach(payment => {
        const method = payment.payment_method || 'unknown';
        fundSources.byPaymentMethod[method] = (fundSources.byPaymentMethod[method] || 0) + payment.amount;
      });

      // Group revenue by trip
      verifiedPayments.forEach(payment => {
        const tripLocation = payment.reservation?.trip?.location || 'Unknown Trip';
        fundSources.byTrip[tripLocation] = (fundSources.byTrip[tripLocation] || 0) + payment.amount;
      });

      // Group revenue by customer
      verifiedPayments.forEach(payment => {
        const customerName = payment.reservation?.customers?.[0]?.customer?.name || 'Unknown Customer';
        fundSources.byCustomer[customerName] = (fundSources.byCustomer[customerName] || 0) + payment.amount;
      });

      // Calculate expense breakdown
      const expenseBreakdown = {
        byCategory: {},
        byVendor: {}
      };

      filteredCosts.forEach(cost => {
        if (cost.payments) {
          const totalPaid = cost.payments.reduce((sum, payment) => sum + payment.amount, 0);
          
          // By category
          expenseBreakdown.byCategory[cost.category] = (expenseBreakdown.byCategory[cost.category] || 0) + totalPaid;
          
          // By vendor
          const vendor = cost.vendor_supplier || 'Unknown Vendor';
          expenseBreakdown.byVendor[vendor] = (expenseBreakdown.byVendor[vendor] || 0) + totalPaid;
        }
      });

      // Calculate fund allocation recommendations
      const reserveFundTarget = totalRevenue * 0.15; // 15% reserve
      const emergencyFundTarget = totalExpenses * 0.25; // 3 months of expenses
      const operationalFund = Math.max(0, netFund - reserveFundTarget - emergencyFundTarget);
      const investmentPotential = Math.max(0, operationalFund * 0.6); // 60% of operational surplus

      const fundAllocation = {
        reserveFund: Math.min(netFund, reserveFundTarget),
        emergencyFund: Math.min(Math.max(0, netFund - reserveFundTarget), emergencyFundTarget),
        operationalFund: operationalFund,
        investmentPotential: investmentPotential
      };

      // Calculate sustainability metrics
      const monthlyExpenses = totalExpenses / 12; // Average monthly expenses
      const monthlyBurnRate = monthlyExpenses;
      const fundsSufficiency = netFund > 0 && monthlyBurnRate > 0 ? netFund / monthlyBurnRate : 0;
      
      let riskLevel = 'low';
      if (fundsSufficiency < 3) riskLevel = 'high';
      else if (fundsSufficiency < 6) riskLevel = 'medium';

      const sustainabilityMetrics = {
        monthlyBurnRate,
        fundsSufficiency,
        riskLevel
      };

      // Generate fund alerts and notifications
      const alerts = {
        lowBalance: null,
        milestones: [],
        allocationSuggestions: [],
        investmentOpportunities: []
      };

      // Low balance warning (if funds cover less than 2 months of expenses)
      if (fundsSufficiency < 2 && netFund > 0) {
        alerts.lowBalance = {
          severity: fundsSufficiency < 1 ? 'critical' : 'warning',
          message: fundsSufficiency < 1 
            ? t('fund.alerts.lowBalance.critical')
            : t('fund.alerts.lowBalance.warning'),
          recommendation: t('fund.alerts.lowBalance.recommendation'),
          daysRemaining: Math.floor(fundsSufficiency * 30)
        };
      }

      // Fund growth milestones
      if (fundGrowth > 20) {
        alerts.milestones.push({
          type: 'growth',
          title: t('fund.alerts.milestones.exceptionalGrowth'),
          message: t('fund.alerts.milestones.outstandingGrowth', { growth: fundGrowth.toFixed(1) }),
          icon: '🎉'
        });
      } else if (fundGrowth > 10) {
        alerts.milestones.push({
          type: 'growth',
          title: t('fund.alerts.milestones.strongGrowth'),
          message: t('fund.alerts.milestones.solidGrowth', { growth: fundGrowth.toFixed(1) }),
          icon: '📈'
        });
      }

      // Profit margin milestones
      if (profitMargin > 40) {
        alerts.milestones.push({
          type: 'profitability',
          title: t('fund.alerts.milestones.highProfitability'),
          message: t('fund.alerts.milestones.excellentMargin', { margin: profitMargin.toFixed(1) }),
          icon: '💰'
        });
      } else if (profitMargin > 25) {
        alerts.milestones.push({
          type: 'profitability',
          title: t('fund.alerts.milestones.goodProfitability'),
          message: t('fund.alerts.milestones.healthyMargin', { margin: profitMargin.toFixed(1) }),
          icon: '✅'
        });
      }

      // Fund allocation suggestions
      if (netFund > reserveFundTarget + emergencyFundTarget) {
        const surplus = netFund - reserveFundTarget - emergencyFundTarget;
        
        alerts.allocationSuggestions.push({
          type: 'surplus',
          title: t('fund.alerts.allocationSuggestions.surplusTitle'),
          message: t('fund.alerts.allocationSuggestions.surplusMessage', { amount: formatCurrencySync(surplus) }),
          suggestion: t('fund.alerts.allocationSuggestions.surplusSuggestion'),
          priority: 'medium'
        });
      }

      if (fundAllocation.reserveFund < reserveFundTarget) {
        const shortfall = reserveFundTarget - fundAllocation.reserveFund;
        alerts.allocationSuggestions.push({
          type: 'reserve',
          title: t('fund.alerts.allocationSuggestions.reserveTitle'),
          message: t('fund.alerts.allocationSuggestions.reserveMessage', { amount: formatCurrencySync(shortfall) }),
          suggestion: t('fund.alerts.allocationSuggestions.reserveSuggestion'),
          priority: 'high'
        });
      }

      if (fundAllocation.emergencyFund < emergencyFundTarget) {
        const shortfall = emergencyFundTarget - fundAllocation.emergencyFund;
        alerts.allocationSuggestions.push({
          type: 'emergency',
          title: t('fund.alerts.allocationSuggestions.emergencyTitle'),
          message: t('fund.alerts.allocationSuggestions.emergencyMessage', { amount: formatCurrencySync(shortfall) }),
          suggestion: t('fund.alerts.allocationSuggestions.emergencySuggestion'),
          priority: 'medium'
        });
      }

      // Investment opportunities
      if (investmentPotential > totalRevenue * 0.1) {
        alerts.investmentOpportunities.push({
          type: 'growth',
          title: t('fund.alerts.investmentOpportunities.highPotential'),
          amount: investmentPotential,
          suggestion: t('fund.alerts.investmentOpportunities.growthSuggestion'),
          riskLevel: 'medium',
          expectedReturn: '15-25%'
        });
      }

      if (investmentPotential > totalRevenue * 0.05 && profitMargin > 30) {
        alerts.investmentOpportunities.push({
          type: 'expansion',
          title: t('fund.alerts.investmentOpportunities.expansionTitle'),
          amount: investmentPotential,
          suggestion: t('fund.alerts.investmentOpportunities.expansionSuggestion'),
          riskLevel: 'low',
          expectedReturn: '10-20%'
        });
      }

      if (netFund > totalRevenue * 0.3) {
        alerts.investmentOpportunities.push({
          type: 'diversification',
          title: t('fund.alerts.investmentOpportunities.diversificationTitle'),
          amount: Math.min(investmentPotential, totalRevenue * 0.1),
          suggestion: t('fund.alerts.investmentOpportunities.diversificationSuggestion'),
          riskLevel: 'medium',
          expectedReturn: '8-15%'
        });
      }

      // Calculate fund performance metrics and KPIs
      const performanceMetrics = {
        kpis: {
          roi: 0,
          fundEfficiency: 0,
          growthRate: 0,
          liquidityRatio: 0,
          fundTurnover: 0,
          performanceScore: 0
        },
        trends: {
          revenueGrowth: [],
          profitabilityTrend: [],
          fundUtilization: []
        },
        benchmarks: {
          industryAvgROI: 12,
          industryAvgProfitMargin: 20,
          industryAvgGrowthRate: 8
        },
        rankings: {
          overall: 'good',
          growth: 'excellent',
          profitability: 'good',
          efficiency: 'average'
        }
      };

      // Calculate ROI (Return on Investment)
      const avgInvestment = (totalRevenue + totalExpenses) / 2;
      performanceMetrics.kpis.roi = avgInvestment > 0 ? ((netFund / avgInvestment) * 100) : 0;

      // Calculate Fund Efficiency (Revenue per unit of expense)
      performanceMetrics.kpis.fundEfficiency = totalExpenses > 0 ? (totalRevenue / totalExpenses) : 0;

      // Growth Rate (using existing fundGrowth calculation)
      performanceMetrics.kpis.growthRate = fundGrowth;

      // Liquidity Ratio (Current funds vs monthly expenses)
      performanceMetrics.kpis.liquidityRatio = monthlyBurnRate > 0 ? (netFund / monthlyBurnRate) : 0;

      // Fund Turnover (Revenue velocity)
      performanceMetrics.kpis.fundTurnover = netFund > 0 ? (totalRevenue / netFund) : 0;

      // Calculate trends from monthly data
      const monthlyData = Object.keys(revenueByMonth).sort();
      if (monthlyData.length >= 2) {
        for (let i = 1; i < monthlyData.length; i++) {
          const currentMonth = monthlyData[i];
          const previousMonth = monthlyData[i - 1];
          
          // Revenue growth trend
          const currentRevenue = revenueByMonth[currentMonth] || 0;
          const previousRevenue = revenueByMonth[previousMonth] || 0;
          const revenueGrowth = previousRevenue > 0 ? ((currentRevenue - previousRevenue) / previousRevenue) * 100 : 0;
          
          performanceMetrics.trends.revenueGrowth.push({
            month: currentMonth,
            growth: revenueGrowth
          });

          // Profitability trend
          const currentExpenses = expensesByMonth[currentMonth] || 0;
          const currentProfit = currentRevenue - currentExpenses;
          const currentProfitMargin = currentRevenue > 0 ? (currentProfit / currentRevenue) * 100 : 0;
          
          performanceMetrics.trends.profitabilityTrend.push({
            month: currentMonth,
            margin: currentProfitMargin
          });

          // Fund utilization trend
          const utilization = currentRevenue > 0 && netFund > 0 ? (currentRevenue / netFund) * 100 : 0;
          performanceMetrics.trends.fundUtilization.push({
            month: currentMonth,
            utilization: Math.min(utilization, 200) // Cap at 200% for readability
          });
        }
      }

      // Performance ranking system
      const rankings = {
        overall: 'average',
        growth: 'average',
        profitability: 'average',
        efficiency: 'average'
      };

      // Growth ranking
      if (performanceMetrics.kpis.growthRate > 15) rankings.growth = 'excellent';
      else if (performanceMetrics.kpis.growthRate > 8) rankings.growth = 'good';
      else if (performanceMetrics.kpis.growthRate > 3) rankings.growth = 'average';
      else rankings.growth = 'poor';

      // Profitability ranking
      if (profitMargin > 30) rankings.profitability = 'excellent';
      else if (profitMargin > 20) rankings.profitability = 'good';
      else if (profitMargin > 10) rankings.profitability = 'average';
      else rankings.profitability = 'poor';

      // Efficiency ranking
      if (performanceMetrics.kpis.fundEfficiency > 1.5) rankings.efficiency = 'excellent';
      else if (performanceMetrics.kpis.fundEfficiency > 1.2) rankings.efficiency = 'good';
      else if (performanceMetrics.kpis.fundEfficiency > 1.0) rankings.efficiency = 'average';
      else rankings.efficiency = 'poor';

      // Overall ranking (weighted average)
      const growthScore = rankings.growth === 'excellent' ? 4 : rankings.growth === 'good' ? 3 : rankings.growth === 'average' ? 2 : 1;
      const profitScore = rankings.profitability === 'excellent' ? 4 : rankings.profitability === 'good' ? 3 : rankings.profitability === 'average' ? 2 : 1;
      const efficiencyScore = rankings.efficiency === 'excellent' ? 4 : rankings.efficiency === 'good' ? 3 : rankings.efficiency === 'average' ? 2 : 1;
      
      const overallScore = (growthScore * 0.4 + profitScore * 0.4 + efficiencyScore * 0.2);
      if (overallScore >= 3.5) rankings.overall = 'excellent';
      else if (overallScore >= 2.5) rankings.overall = 'good';
      else if (overallScore >= 1.5) rankings.overall = 'average';
      else rankings.overall = 'poor';

      // Performance Score (0-100)
      performanceMetrics.kpis.performanceScore = Math.min(100, (overallScore / 4) * 100);

      performanceMetrics.rankings = rankings;

      // Generate fund utilization recommendations
      const utilizationRecommendations = {
        strategic: [],
        tactical: [],
        seasonal: [],
        riskManagement: [],
        growthOpportunities: []
      };

      // Strategic recommendations based on fund position
      if (netFund > totalRevenue * 0.4) {
        utilizationRecommendations.strategic.push({
          priority: 'high',
          title: t('fund.recommendations.strategic.diversifyRevenue.title'),
          description: t('fund.recommendations.strategic.diversifyRevenue.description'),
          action: t('fund.recommendations.strategic.diversifyRevenue.action'),
          expectedImpact: t('fund.recommendations.strategic.diversifyRevenue.expectedImpact'),
          timeline: t('fund.recommendations.timelines.threeToSixMonths'),
          investmentRange: [totalRevenue * 0.1, totalRevenue * 0.2]
        });
      }

      if (fundAllocation.reserveFund >= reserveFundTarget && fundAllocation.emergencyFund >= emergencyFundTarget) {
        utilizationRecommendations.strategic.push({
          priority: 'medium',
          title: t('fund.recommendations.strategic.expandMarket.title'),
          description: t('fund.recommendations.strategic.expandMarket.description'),
          action: t('fund.recommendations.strategic.expandMarket.action'),
          expectedImpact: t('fund.recommendations.strategic.expandMarket.expectedImpact'),
          timeline: t('fund.recommendations.timelines.sixToTwelveMonths'),
          investmentRange: [totalRevenue * 0.05, totalRevenue * 0.15]
        });
      }

      // Tactical recommendations for immediate optimization
      if (performanceMetrics.kpis.fundEfficiency < 1.3) {
        utilizationRecommendations.tactical.push({
          priority: 'high',
          title: t('fund.recommendations.tactical.optimizeEfficiency.title'),
          description: t('fund.recommendations.tactical.optimizeEfficiency.description'),
          action: t('fund.recommendations.tactical.optimizeEfficiency.action'),
          expectedImpact: t('fund.recommendations.tactical.optimizeEfficiency.expectedImpact'),
          timeline: t('fund.recommendations.timelines.oneToThreeMonths'),
          investmentRange: [totalExpenses * 0.02, totalExpenses * 0.05]
        });
      }

      if (performanceMetrics.kpis.liquidityRatio > 6) {
        utilizationRecommendations.tactical.push({
          priority: 'medium',
          title: t('fund.recommendations.tactical.deployLiquidity.title'),
          description: t('fund.recommendations.tactical.deployLiquidity.description'),
          action: t('fund.recommendations.tactical.deployLiquidity.action'),
          expectedImpact: t('fund.recommendations.tactical.deployLiquidity.expectedImpact'),
          timeline: t('fund.recommendations.timelines.oneToTwoMonths'),
          investmentRange: [(netFund - monthlyBurnRate * 3) * 0.3, (netFund - monthlyBurnRate * 3) * 0.6]
        });
      }

      // Seasonal utilization recommendations
      const currentMonth = new Date().getMonth();
      const isHighSeason = currentMonth >= 5 && currentMonth <= 8; // June-September for travel
      const isPeakBooking = currentMonth >= 2 && currentMonth <= 4; // March-May booking period

      if (isHighSeason && netFund > monthlyBurnRate * 2) {
        utilizationRecommendations.seasonal.push({
          priority: 'high',
          title: t('fund.recommendations.seasonal.highSeasonCapacity.title'),
          description: t('fund.recommendations.seasonal.highSeasonCapacity.description'),
          action: t('fund.recommendations.seasonal.highSeasonCapacity.action'),
          expectedImpact: t('fund.recommendations.seasonal.highSeasonCapacity.expectedImpact'),
          timeline: t('fund.recommendations.timelines.immediate'),
          investmentRange: [monthlyBurnRate * 0.5, monthlyBurnRate * 1.2]
        });
      }

      if (isPeakBooking && performanceMetrics.kpis.growthRate > 5) {
        utilizationRecommendations.seasonal.push({
          priority: 'medium',
          title: t('fund.recommendations.seasonal.marketingCampaign.title'),
          description: t('fund.recommendations.seasonal.marketingCampaign.description'),
          action: t('fund.recommendations.seasonal.marketingCampaign.action'),
          expectedImpact: t('fund.recommendations.seasonal.marketingCampaign.expectedImpact'),
          timeline: t('fund.recommendations.timelines.nextTwoMonths'),
          investmentRange: [totalRevenue * 0.03, totalRevenue * 0.08]
        });
      }

      // Risk management recommendations
      if (sustainabilityMetrics.riskLevel === 'high') {
        utilizationRecommendations.riskManagement.push({
          priority: 'critical',
          title: t('fund.recommendations.riskManagement.strengthenReserves.title'),
          description: t('fund.recommendations.riskManagement.strengthenReserves.description'),
          action: t('fund.recommendations.riskManagement.strengthenReserves.action'),
          expectedImpact: t('fund.recommendations.riskManagement.strengthenReserves.expectedImpact'),
          timeline: t('fund.recommendations.timelines.immediate'),
          investmentRange: [0, monthlyBurnRate * 0.5]
        });
      }

      if (sustainabilityMetrics.riskLevel === 'medium' && fundAllocation.emergencyFund < emergencyFundTarget) {
        utilizationRecommendations.riskManagement.push({
          priority: 'high',
          title: t('fund.recommendations.riskManagement.buildEmergencyReserves.title'),
          description: t('fund.recommendations.riskManagement.buildEmergencyReserves.description'),
          action: t('fund.recommendations.riskManagement.buildEmergencyReserves.action'),
          expectedImpact: t('fund.recommendations.riskManagement.buildEmergencyReserves.expectedImpact'),
          timeline: t('fund.recommendations.timelines.oneToTwoMonths'),
          investmentRange: [emergencyFundTarget - fundAllocation.emergencyFund, emergencyFundTarget - fundAllocation.emergencyFund]
        });
      }

      // Growth opportunity recommendations
      if (performanceMetrics.rankings.growth === 'excellent' && netFund > totalRevenue * 0.2) {
        utilizationRecommendations.growthOpportunities.push({
          priority: 'high',
          title: t('fund.recommendations.growth.scaleOperations.title'),
          description: t('fund.recommendations.growth.scaleOperations.description'),
          action: t('fund.recommendations.growth.scaleOperations.action'),
          expectedImpact: t('fund.recommendations.growth.scaleOperations.expectedImpact'),
          timeline: t('fund.recommendations.timelines.threeToNineMonths'),
          investmentRange: [totalRevenue * 0.15, totalRevenue * 0.3]
        });
      }

      if (performanceMetrics.kpis.roi > performanceMetrics.benchmarks.industryAvgROI * 1.2) {
        utilizationRecommendations.growthOpportunities.push({
          priority: 'medium',
          title: t('fund.recommendations.growth.technologyInvestment.title'),
          description: t('fund.recommendations.growth.technologyInvestment.description'),
          action: t('fund.recommendations.growth.technologyInvestment.action'),
          expectedImpact: t('fund.recommendations.growth.technologyInvestment.expectedImpact'),
          timeline: t('fund.recommendations.timelines.twoToSixMonths'),
          investmentRange: [totalRevenue * 0.05, totalRevenue * 0.12]
        });
      }

      // Partnership and acquisition opportunities
      if (netFund > totalRevenue * 0.5 && performanceMetrics.rankings.overall === 'excellent') {
        utilizationRecommendations.growthOpportunities.push({
          priority: 'medium',
          title: t('fund.recommendations.growth.strategicPartnership.title'),
          description: t('fund.recommendations.growth.strategicPartnership.description'),
          action: t('fund.recommendations.growth.strategicPartnership.action'),
          expectedImpact: t('fund.recommendations.growth.strategicPartnership.expectedImpact'),
          timeline: t('fund.recommendations.timelines.sixToTwelveMonths'),
          investmentRange: [totalRevenue * 0.1, totalRevenue * 0.25]
        });
      }

      // Generate cash flow forecasting
      const cashFlowForecast = {
        projections: [],
        scenarios: { conservative: [], realistic: [], optimistic: [] },
        insights: { fundTrend: 'stable', riskPeriods: [], opportunities: [], recommendations: [] },
        assumptions: { revenueGrowth: 0, costInflation: 0, seasonalityFactor: 1, marketConditions: 'stable' }
      };

      // Calculate historical trends and patterns
      const historicalData = [];
      const forecastDate = new Date();
      
      // Generate 12 months of historical data analysis
      for (let i = 11; i >= 0; i--) {
        const targetDate = new Date(forecastDate.getFullYear(), forecastDate.getMonth() - i, 1);
        const monthKey = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}`;
        
        historicalData.push({
          month: monthKey,
          date: targetDate,
          revenue: revenueByMonth[monthKey] || 0,
          expenses: expensesByMonth[monthKey] || 0,
          netFlow: (revenueByMonth[monthKey] || 0) - (expensesByMonth[monthKey] || 0)
        });
      }

      // Calculate growth trends
      const recentMonths = historicalData.slice(-6);
      const earlierMonths = historicalData.slice(0, 6);
      
      const recentAvgRevenue = recentMonths.reduce((sum, m) => sum + m.revenue, 0) / recentMonths.length;
      const earlierAvgRevenue = earlierMonths.reduce((sum, m) => sum + m.revenue, 0) / earlierMonths.length;
      const recentAvgExpenses = recentMonths.reduce((sum, m) => sum + m.expenses, 0) / recentMonths.length;
      const earlierAvgExpenses = earlierMonths.reduce((sum, m) => sum + m.expenses, 0) / earlierMonths.length;

      const revenueGrowthRate = earlierAvgRevenue > 0 ? ((recentAvgRevenue - earlierAvgRevenue) / earlierAvgRevenue) * 100 : 0;
      const expenseGrowthRate = earlierAvgExpenses > 0 ? ((recentAvgExpenses - earlierAvgExpenses) / earlierAvgExpenses) * 100 : 0;

      // Set forecasting assumptions
      cashFlowForecast.assumptions = {
        revenueGrowth: Math.max(-20, Math.min(50, revenueGrowthRate)), // Cap between -20% and 50%
        costInflation: Math.max(0, Math.min(25, expenseGrowthRate)), // Cap between 0% and 25%
        seasonalityFactor: 1 + (performanceMetrics.kpis.growthRate / 100),
        marketConditions: performanceMetrics.rankings.overall
      };

      // Detect seasonality patterns
      const monthlySeasonality = {};
      for (let month = 1; month <= 12; month++) {
        const monthData = historicalData.filter(m => m.date.getMonth() + 1 === month);
        const avgRevenue = monthData.reduce((sum, m) => sum + m.revenue, 0) / Math.max(monthData.length, 1);
        const overallAvg = historicalData.reduce((sum, m) => sum + m.revenue, 0) / historicalData.length;
        monthlySeasonality[month] = overallAvg > 0 ? avgRevenue / overallAvg : 1;
      }

      // Generate 12-month projections
      let currentFund = netFund;
      const avgMonthlyRevenue = recentAvgRevenue;
      const avgMonthlyExpenses = recentAvgExpenses;

      for (let i = 1; i <= 12; i++) {
        const futureDate = new Date(forecastDate.getFullYear(), forecastDate.getMonth() + i, 1);
        const seasonalMultiplier = monthlySeasonality[futureDate.getMonth() + 1] || 1;

        // Conservative scenario (10% lower revenue, 5% higher costs)
        const conservativeRevenue = avgMonthlyRevenue * (1 + cashFlowForecast.assumptions.revenueGrowth / 100 * 0.7) * seasonalMultiplier * 0.9;
        const conservativeExpenses = avgMonthlyExpenses * (1 + cashFlowForecast.assumptions.costInflation / 100) * 1.05;
        const conservativeNetFlow = conservativeRevenue - conservativeExpenses;
        const conservativeFund = (cashFlowForecast.scenarios.conservative[i-2]?.cumulativeFund || currentFund) + conservativeNetFlow;

        // Realistic scenario (expected growth/costs)
        const realisticRevenue = avgMonthlyRevenue * (1 + cashFlowForecast.assumptions.revenueGrowth / 100) * seasonalMultiplier;
        const realisticExpenses = avgMonthlyExpenses * (1 + cashFlowForecast.assumptions.costInflation / 100);
        const realisticNetFlow = realisticRevenue - realisticExpenses;
        const realisticFund = (cashFlowForecast.scenarios.realistic[i-2]?.cumulativeFund || currentFund) + realisticNetFlow;

        // Optimistic scenario (20% higher revenue, same costs)
        const optimisticRevenue = avgMonthlyRevenue * (1 + cashFlowForecast.assumptions.revenueGrowth / 100 * 1.3) * seasonalMultiplier * 1.2;
        const optimisticExpenses = avgMonthlyExpenses * (1 + cashFlowForecast.assumptions.costInflation / 100 * 0.8);
        const optimisticNetFlow = optimisticRevenue - optimisticExpenses;
        const optimisticFund = (cashFlowForecast.scenarios.optimistic[i-2]?.cumulativeFund || currentFund) + optimisticNetFlow;

        const monthData = {
          month: i,
          date: futureDate,
          monthName: futureDate.toLocaleDateString('en', { month: 'short', year: 'numeric' })
        };

        cashFlowForecast.scenarios.conservative.push({
          ...monthData,
          projectedRevenue: conservativeRevenue,
          projectedExpenses: conservativeExpenses,
          netCashFlow: conservativeNetFlow,
          cumulativeFund: conservativeFund
        });

        cashFlowForecast.scenarios.realistic.push({
          ...monthData,
          projectedRevenue: realisticRevenue,
          projectedExpenses: realisticExpenses,
          netCashFlow: realisticNetFlow,
          cumulativeFund: realisticFund
        });

        cashFlowForecast.scenarios.optimistic.push({
          ...monthData,
          projectedRevenue: optimisticRevenue,
          projectedExpenses: optimisticExpenses,
          netCashFlow: optimisticNetFlow,
          cumulativeFund: optimisticFund
        });
      }

      // Use realistic scenario as main projections
      cashFlowForecast.projections = cashFlowForecast.scenarios.realistic;

      // Analyze fund trends
      const finalRealisticFund = cashFlowForecast.scenarios.realistic[11].cumulativeFund;
      const midRealisticFund = cashFlowForecast.scenarios.realistic[5].cumulativeFund;
      
      if (finalRealisticFund > currentFund * 1.2) {
        cashFlowForecast.insights.fundTrend = 'growing';
      } else if (finalRealisticFund < currentFund * 0.8) {
        cashFlowForecast.insights.fundTrend = 'declining';
      } else {
        cashFlowForecast.insights.fundTrend = 'stable';
      }

      // Identify risk periods (negative or critically low funds)
      cashFlowForecast.scenarios.realistic.forEach((projection, index) => {
        const monthlyBurnRateEstimate = avgMonthlyExpenses * 1.5; // Safety margin
        if (projection.cumulativeFund < monthlyBurnRateEstimate) {
          cashFlowForecast.insights.riskPeriods.push({
            month: projection.monthName,
            fundLevel: projection.cumulativeFund,
            severity: projection.cumulativeFund < 0 ? 'critical' : 'warning',
            description: projection.cumulativeFund < 0 
              ? 'Projected fund depletion - immediate action required'
              : 'Fund level below safety threshold'
          });
        }
      });

      // Identify opportunities (periods of strong fund growth)
      cashFlowForecast.scenarios.realistic.forEach((projection, index) => {
        if (projection.netCashFlow > avgMonthlyRevenue * 0.3 && projection.cumulativeFund > currentFund * 1.5) {
          cashFlowForecast.insights.opportunities.push({
            month: projection.monthName,
            fundLevel: projection.cumulativeFund,
            excessFunds: projection.cumulativeFund - currentFund,
            description: 'Strong fund growth period - consider strategic investments'
          });
        }
      });

      // Generate recommendations based on forecast analysis
      if (cashFlowForecast.insights.fundTrend === 'declining') {
        cashFlowForecast.insights.recommendations.push({
          type: 'urgent',
          title: 'Revenue Enhancement Required',
          description: 'Forecast shows declining fund trend over next 12 months',
          action: 'Focus on revenue growth initiatives and cost optimization',
          priority: 'high'
        });
      }

      if (cashFlowForecast.insights.riskPeriods.length > 0) {
        cashFlowForecast.insights.recommendations.push({
          type: 'risk-mitigation',
          title: 'Cash Flow Risk Management',
          description: `${cashFlowForecast.insights.riskPeriods.length} period(s) of low fund levels identified`,
          action: 'Build emergency reserves and plan for cash flow gaps',
          priority: 'critical'
        });
      }

      if (cashFlowForecast.insights.opportunities.length > 2) {
        cashFlowForecast.insights.recommendations.push({
          type: 'growth',
          title: 'Strategic Investment Timing',
          description: `${cashFlowForecast.insights.opportunities.length} periods of strong fund growth identified`,
          action: 'Plan strategic investments during high fund periods',
          priority: 'medium'
        });
      }

      // Seasonal insights
      const highSeasonMonths = cashFlowForecast.projections.filter(p => 
        [6, 7, 8, 9].includes(p.date.getMonth() + 1) // June-September
      ).reduce((sum, p) => sum + p.projectedRevenue, 0);
      
      const lowSeasonMonths = cashFlowForecast.projections.filter(p => 
        [11, 12, 1, 2].includes(p.date.getMonth() + 1) // Nov-Feb
      ).reduce((sum, p) => sum + p.projectedRevenue, 0);

      if (highSeasonMonths > lowSeasonMonths * 1.5) {
        cashFlowForecast.insights.recommendations.push({
          type: 'seasonal',
          title: 'Seasonal Cash Flow Management',
          description: 'Strong seasonal revenue patterns detected',
          action: 'Optimize fund allocation for seasonal variations',
          priority: 'medium'
        });
      }

      setFundData({
        totalRevenue,
        totalExpenses,
        netFund,
        revenueByMonth,
        expensesByMonth,
        netFundByMonth,
        recentRevenue,
        recentExpenses,
        fundGrowth,
        profitMargin,
        fundSources,
        fundAllocation,
        expenseBreakdown,
        sustainabilityMetrics,
        alerts,
        performanceMetrics,
        utilizationRecommendations,
        cashFlowForecast
      });

    } catch (err) {
      console.error('Error fetching fund data:', err);
      setError(err.message);
      showError(t('fund.fetchError'));
    } finally {
      setIsLoading(false);
    }
  };

  // Clear all filters
  const handleClearFilters = () => {
    setSearchTerm('');
    setSeasonFilter({ start: 'all', end: 'all' });
    setDateRange('all');
  };

  // Helper function to check if a season falls within the selected range
  const isSeasonInRange = (season) => {
    if (!season) return false;
    
    const { start, end } = seasonFilter;
    
    // If both start and end are 'all', show everything
    if (start === 'all' && end === 'all') return true;
    
    const seasonYear = parseInt(season);
    const startYear = start === 'all' ? -Infinity : parseInt(start);
    const endYear = end === 'all' ? Infinity : parseInt(end);
    
    return seasonYear >= startYear && seasonYear <= endYear;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96">
        <div className="text-red-500 text-xl mb-4">⚠️</div>
        <div className="text-gray-600 dark:text-gray-400 text-center">
          <p className="text-lg font-medium">{t('fund.errorTitle')}</p>
          <p className="text-sm mt-2">{t('fund.fetchError')}</p>
          <button
            onClick={fetchFundData}
            className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            {t('common.retry')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {t('fund.title')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            {t('fund.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={handleClearFilters}
            className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors flex items-center gap-2"
            disabled={searchTerm === '' && seasonFilter.start === 'all' && seasonFilter.end === 'all' && dateRange === 'all'}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            {t('common.clearFilters')}
          </button>
          <button
            onClick={fetchFundData}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {t('common.refresh')}
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          {t('common.filters')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search Input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('common.search')}
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('fund.searchPlaceholder')}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
              />
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Season Range Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('trips.seasonRange')}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <SeasonSelector
                value={seasonFilter.start}
                onChange={(value) => setSeasonFilter({ ...seasonFilter, start: value })}
                placeholder={t('trips.seasonFrom')}
                showAllOption={true}
                className="w-full"
              />
              <SeasonSelector
                value={seasonFilter.end}
                onChange={(value) => setSeasonFilter({ ...seasonFilter, end: value })}
                placeholder={t('trips.seasonTo')}
                showAllOption={true}
                className="w-full"
              />
            </div>
          </div>

          {/* Date Range Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('fund.dateRange.title')}
            </label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="all">{t('fund.dateRange.all')}</option>
              <option value="thisYear">{t('fund.dateRange.thisYear')}</option>
              <option value="thisMonth">{t('fund.dateRange.thisMonth')}</option>
              <option value="lastMonth">{t('fund.dateRange.lastMonth')}</option>
            </select>
          </div>

          {/* Filter Summary */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('fund.filterStatus')}
            </label>
            <div className="flex flex-wrap gap-2">
              {searchTerm && (
                <span className="px-2 py-1 bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 rounded-full text-xs">
                  {t('common.search')}: "{searchTerm}"
                </span>
              )}
              {(seasonFilter.start !== 'all' || seasonFilter.end !== 'all') && (
                <span className="px-2 py-1 bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 rounded-full text-xs">
                  {t('trips.season')}: 
                  {seasonFilter.start !== 'all' && seasonFilter.end !== 'all' 
                    ? ` ${seasonFilter.start} هـ - ${seasonFilter.end} هـ`
                    : seasonFilter.start !== 'all' 
                    ? ` ≥ ${seasonFilter.start} هـ`
                    : ` ≤ ${seasonFilter.end} هـ`
                  }
                </span>
              )}
              {dateRange !== 'all' && (
                <span className="px-2 py-1 bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 rounded-full text-xs">
                  {t('fund.dateRange.title')}: {t(`fund.dateRange.${dateRange}`)}
                </span>
              )}
              {searchTerm === '' && seasonFilter.start === 'all' && seasonFilter.end === 'all' && dateRange === 'all' && (
                <span className="px-2 py-1 bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400 rounded-full text-xs">
                  {t('fund.noFiltersApplied')}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Net Fund Balance */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-primary-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('fund.netFund')}
              </p>
              <p className={`text-2xl font-bold ${
                fundData.netFund >= 0 
                  ? 'text-green-600 dark:text-green-400' 
                  : 'text-red-600 dark:text-red-400'
              }`}>
                {formatCurrencySync(fundData.netFund)}
              </p>
            </div>
            <div className={`p-3 rounded-full ${
              fundData.netFund >= 0 
                ? 'bg-green-100 dark:bg-green-900/30' 
                : 'bg-red-100 dark:bg-red-900/30'
            }`}>
              <svg className={`w-6 h-6 ${
                fundData.netFund >= 0 
                  ? 'text-green-600 dark:text-green-400' 
                  : 'text-red-600 dark:text-red-400'
              }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
            </div>
          </div>
        </div>

        {/* Total Revenue */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-green-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('fund.totalRevenue')}
              </p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                {formatCurrencySync(fundData.totalRevenue)}
              </p>
            </div>
            <div className="p-3 rounded-full bg-green-100 dark:bg-green-900/30">
              <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            </div>
          </div>
        </div>

        {/* Total Expenses */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-red-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('fund.totalExpenses')}
              </p>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                {formatCurrencySync(fundData.totalExpenses)}
              </p>
            </div>
            <div className="p-3 rounded-full bg-red-100 dark:bg-red-900/30">
              <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" />
              </svg>
            </div>
          </div>
        </div>

        {/* Profit Margin */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-blue-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('fund.profitMargin')}
              </p>
              <p className={`text-2xl font-bold ${
                fundData.profitMargin >= 0 
                  ? 'text-blue-600 dark:text-blue-400' 
                  : 'text-red-600 dark:text-red-400'
              }`}>
                {fundData.profitMargin.toFixed(1)}%
              </p>
            </div>
            <div className="p-3 rounded-full bg-blue-100 dark:bg-blue-900/30">
              <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m4 0V5a2 2 0 00-2-2h-2a2 2 0 00-2 2v14a2 2 0 002 2h2a2 2 0 002-2z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Fund Alerts and Notifications */}
      {(fundData.alerts.lowBalance || 
        fundData.alerts.milestones.length > 0 || 
        fundData.alerts.allocationSuggestions.length > 0 || 
        fundData.alerts.investmentOpportunities.length > 0) && (
        <div className="space-y-4">
          {/* Low Balance Warning */}
          {fundData.alerts.lowBalance && (
            <div className={`rounded-xl shadow-lg p-6 border-l-4 ${
              fundData.alerts.lowBalance.severity === 'critical'
                ? 'bg-red-50 dark:bg-red-900/20 border-red-500'
                : 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-500'
            }`}>
              <div className="flex items-start gap-4">
                <div className={`p-3 rounded-full ${
                  fundData.alerts.lowBalance.severity === 'critical'
                    ? 'bg-red-100 dark:bg-red-900/30'
                    : 'bg-yellow-100 dark:bg-yellow-900/30'
                }`}>
                  <svg className={`w-6 h-6 ${
                    fundData.alerts.lowBalance.severity === 'critical'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-yellow-600 dark:text-yellow-400'
                  }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <h3 className={`text-lg font-semibold ${
                    fundData.alerts.lowBalance.severity === 'critical'
                      ? 'text-red-800 dark:text-red-200'
                      : 'text-yellow-800 dark:text-yellow-200'
                  }`}>
                    {t('fund.alerts.lowBalance.title')}
                  </h3>
                  <p className={`mt-1 ${
                    fundData.alerts.lowBalance.severity === 'critical'
                      ? 'text-red-700 dark:text-red-300'
                      : 'text-yellow-700 dark:text-yellow-300'
                  }`}>
                    {fundData.alerts.lowBalance.message}
                  </p>
                  <p className={`mt-2 text-sm ${
                    fundData.alerts.lowBalance.severity === 'critical'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-yellow-600 dark:text-yellow-400'
                  }`}>
                    <strong>{t('fund.alerts.recommendation')}:</strong> {fundData.alerts.lowBalance.recommendation}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      fundData.alerts.lowBalance.severity === 'critical'
                        ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                        : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                    }`}>
                      {fundData.alerts.lowBalance.daysRemaining} {t('fund.alerts.daysRemaining')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Milestones */}
          {fundData.alerts.milestones.length > 0 && (
            <div className="bg-green-50 dark:bg-green-900/20 rounded-xl shadow-lg p-6 border-l-4 border-green-500">
              <h3 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-4">
                {t('fund.alerts.milestones.title')}
              </h3>
              <div className="space-y-3">
                {fundData.alerts.milestones.map((milestone, index) => (
                  <div key={index} className="flex items-center gap-4 p-3 bg-green-100 dark:bg-green-900/30 rounded-lg">
                    <span className="text-2xl">{milestone.icon}</span>
                    <div>
                      <h4 className="font-medium text-green-800 dark:text-green-200">
                        {milestone.title}
                      </h4>
                      <p className="text-sm text-green-600 dark:text-green-400">
                        {milestone.message}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Allocation Suggestions */}
          {fundData.alerts.allocationSuggestions.length > 0 && (
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl shadow-lg p-6 border-l-4 border-blue-500">
              <h3 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-4">
                {t('fund.alerts.allocationSuggestions.title')}
              </h3>
              <div className="space-y-3">
                {fundData.alerts.allocationSuggestions.map((suggestion, index) => (
                  <div key={index} className={`p-4 rounded-lg border-l-4 ${
                    suggestion.priority === 'high'
                      ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-500'
                      : 'bg-blue-100 dark:bg-blue-900/30 border-blue-400'
                  }`}>
                    <div className="flex justify-between items-start mb-2">
                      <h4 className={`font-medium ${
                        suggestion.priority === 'high'
                          ? 'text-orange-800 dark:text-orange-200'
                          : 'text-blue-800 dark:text-blue-200'
                      }`}>
                        {suggestion.title}
                      </h4>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        suggestion.priority === 'high'
                          ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                      }`}>
                        {t(`fund.alerts.priority.${suggestion.priority}`)}
                      </span>
                    </div>
                    <p className={`text-sm mb-2 ${
                      suggestion.priority === 'high'
                        ? 'text-orange-700 dark:text-orange-300'
                        : 'text-blue-700 dark:text-blue-300'
                    }`}>
                      {suggestion.message}
                    </p>
                    <p className={`text-xs ${
                      suggestion.priority === 'high'
                        ? 'text-orange-600 dark:text-orange-400'
                        : 'text-blue-600 dark:text-blue-400'
                    }`}>
                      <strong>{t('fund.alerts.suggestion')}:</strong> {suggestion.suggestion}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Investment Opportunities */}
          {fundData.alerts.investmentOpportunities.length > 0 && (
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl shadow-lg p-6 border-l-4 border-purple-500">
              <h3 className="text-lg font-semibold text-purple-800 dark:text-purple-200 mb-4">
                {t('fund.alerts.investmentOpportunities.title')}
              </h3>
              <div className="space-y-4">
                {fundData.alerts.investmentOpportunities.map((opportunity, index) => (
                  <div key={index} className="p-4 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="font-medium text-purple-800 dark:text-purple-200">
                        {opportunity.title}
                      </h4>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-purple-800 dark:text-purple-200">
                          {formatCurrencySync(opportunity.amount)}
                        </span>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          opportunity.riskLevel === 'low'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                            : opportunity.riskLevel === 'medium'
                            ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                            : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                        }`}>
                          {t(`fund.alerts.riskLevel.${opportunity.riskLevel}`)}
                        </span>
                      </div>
                    </div>
                    <p className="text-sm text-purple-700 dark:text-purple-300 mb-2">
                      {opportunity.suggestion}
                    </p>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-purple-600 dark:text-purple-400">
                        <strong>{t('fund.alerts.expectedReturn')}:</strong> {opportunity.expectedReturn}
                      </span>
                      <span className="text-purple-600 dark:text-purple-400">
                        {t(`fund.alerts.investmentType.${opportunity.type}`)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Revenue */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {t('fund.recentRevenue')}
          </h3>
          <div className="space-y-3">
            {fundData.recentRevenue.length > 0 ? (
              fundData.recentRevenue.map((payment) => (
                <div key={payment.id} className="flex justify-between items-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {payment.reservation?.customers?.[0]?.customer?.name || t('fund.unknownCustomer')}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {formatDateSync(payment.payment_date)} • {payment.payment_method}
                    </p>
                  </div>
                  <span className="font-bold text-green-600 dark:text-green-400">
                    +{formatCurrencySync(payment.amount)}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                {t('fund.noRecentRevenue')}
              </div>
            )}
          </div>
        </div>

        {/* Recent Expenses */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {t('fund.recentExpenses')}
          </h3>
          <div className="space-y-3">
            {fundData.recentExpenses.length > 0 ? (
              fundData.recentExpenses.map((expense) => (
                <div key={expense.id} className="flex justify-between items-center p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {expense.vendorSupplier || t(`costs.categories.${expense.costCategory}`)}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {formatDateSync(expense.payment_date)} • {expense.payment_method}
                    </p>
                  </div>
                  <span className="font-bold text-red-600 dark:text-red-400">
                    -{formatCurrencySync(expense.amount)}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                {t('fund.noRecentExpenses')}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Fund Analysis Summary */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          {t('fund.analysisTitle')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="text-3xl mb-2">💰</div>
            <h4 className="font-medium text-gray-900 dark:text-white">
              {t('fund.fundStatus')}
            </h4>
            <p className={`text-sm mt-1 ${
              fundData.netFund >= 0 
                ? 'text-green-600 dark:text-green-400' 
                : 'text-red-600 dark:text-red-400'
            }`}>
              {fundData.netFund >= 0 ? t('fund.positive') : t('fund.negative')}
            </p>
          </div>
          <div className="text-center">
            <div className="text-3xl mb-2">📈</div>
            <h4 className="font-medium text-gray-900 dark:text-white">
              {t('fund.profitMargin')}
            </h4>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {fundData.profitMargin.toFixed(1)}% {t('fund.margin')}
            </p>
          </div>
          <div className="text-center">
            <div className="text-3xl mb-2">🎯</div>
            <h4 className="font-medium text-gray-900 dark:text-white">
              {t('fund.recommendation')}
            </h4>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {fundData.netFund >= 0 
                ? t('fund.recommendationPositive')
                : t('fund.recommendationNegative')
              }
            </p>
          </div>
        </div>
      </div>

      {/* Fund Breakdown Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Fund Sources Breakdown */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {t('fund.breakdown.fundSources')}
          </h3>
          
          {/* Payment Methods */}
          <div className="mb-6">
            <h4 className="text-md font-medium text-gray-700 dark:text-gray-300 mb-3">
              {t('fund.breakdown.byPaymentMethod')}
            </h4>
            <div className="space-y-2">
              {Object.entries(fundData.fundSources.byPaymentMethod).map(([method, amount]) => (
                <div key={method} className="flex justify-between items-center">
                  <span className="text-sm text-gray-600 dark:text-gray-400 capitalize">
                    {method === 'CCP' ? 'CCP' : method === 'gold' ? t('payments.methods.gold') : t(`payments.methods.${method}`) || method}
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="w-20 bg-gray-200 dark:bg-gray-600 rounded-full h-2">
                      <div 
                        className="bg-blue-500 h-2 rounded-full" 
                        style={{ width: `${(amount / fundData.totalRevenue) * 100}%` }}
                      ></div>
                    </div>
                    <span className="text-sm font-medium text-gray-900 dark:text-white min-w-[80px] text-right">
                      {formatCurrencySync(amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Contributing Trips */}
          <div>
            <h4 className="text-md font-medium text-gray-700 dark:text-gray-300 mb-3">
              {t('fund.breakdown.topTrips')}
            </h4>
            <div className="space-y-2">
              {Object.entries(fundData.fundSources.byTrip)
                .sort(([,a], [,b]) => b - a)
                .slice(0, 5)
                .map(([trip, amount]) => (
                <div key={trip} className="flex justify-between items-center">
                  <span className="text-sm text-gray-600 dark:text-gray-400 truncate max-w-[150px]">
                    {trip}
                  </span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {formatCurrencySync(amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Fund Allocation Recommendations */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {t('fund.breakdown.fundAllocation')}
          </h3>
          
          <div className="space-y-4">
            {/* Reserve Fund */}
            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
                  {t('fund.breakdown.reserveFund')}
                </span>
                <span className="text-sm font-bold text-blue-700 dark:text-blue-300">
                  {formatCurrencySync(fundData.fundAllocation.reserveFund)}
                </span>
              </div>
              <p className="text-xs text-blue-600 dark:text-blue-400">
                {t('fund.breakdown.reserveFundDesc')}
              </p>
            </div>

            {/* Emergency Fund */}
            <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-orange-700 dark:text-orange-300">
                  {t('fund.breakdown.emergencyFund')}
                </span>
                <span className="text-sm font-bold text-orange-700 dark:text-orange-300">
                  {formatCurrencySync(fundData.fundAllocation.emergencyFund)}
                </span>
              </div>
              <p className="text-xs text-orange-600 dark:text-orange-400">
                {t('fund.breakdown.emergencyFundDesc')}
              </p>
            </div>

            {/* Investment Potential */}
            <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-green-700 dark:text-green-300">
                  {t('fund.breakdown.investmentPotential')}
                </span>
                <span className="text-sm font-bold text-green-700 dark:text-green-300">
                  {formatCurrencySync(fundData.fundAllocation.investmentPotential)}
                </span>
              </div>
              <p className="text-xs text-green-600 dark:text-green-400">
                {t('fund.breakdown.investmentPotentialDesc')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Expense Breakdown & Sustainability Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Expense Breakdown */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {t('fund.breakdown.expenseBreakdown')}
          </h3>
          
          <div className="space-y-3">
            {Object.entries(fundData.expenseBreakdown.byCategory)
              .sort(([,a], [,b]) => b - a)
              .map(([category, amount]) => (
              <div key={category} className="flex justify-between items-center p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className="text-lg">
                    {category === 'flights' ? '✈️' : 
                     category === 'hotels' ? '🏨' : 
                     category === 'transportation' ? '🚗' : 
                     category === 'rent' ? '🏢' : 
                     category === 'salaries' ? '👥' : 
                     category === 'electricity' ? '⚡' : 
                     category === 'telephone' ? '📞' : '📋'}
                  </span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {t(`costs.categories.${category}`)}
                  </span>
                </div>
                <span className="text-sm font-bold text-red-600 dark:text-red-400">
                  {formatCurrencySync(amount)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Sustainability Metrics */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {t('fund.breakdown.sustainabilityMetrics')}
          </h3>
          
          <div className="space-y-4">
            {/* Monthly Burn Rate */}
            <div className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t('fund.breakdown.monthlyBurnRate')}
                </span>
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  {formatCurrencySync(fundData.sustainabilityMetrics.monthlyBurnRate)}
                </span>
              </div>
              <p className="text-xs text-gray-600 dark:text-gray-400">
                {t('fund.breakdown.monthlyBurnRateDesc')}
              </p>
            </div>

            {/* Funds Sufficiency */}
            <div className={`p-4 rounded-lg ${
              fundData.sustainabilityMetrics.riskLevel === 'high' 
                ? 'bg-red-50 dark:bg-red-900/20' 
                : fundData.sustainabilityMetrics.riskLevel === 'medium'
                ? 'bg-yellow-50 dark:bg-yellow-900/20'
                : 'bg-green-50 dark:bg-green-900/20'
            }`}>
              <div className="flex justify-between items-center mb-2">
                <span className={`text-sm font-medium ${
                  fundData.sustainabilityMetrics.riskLevel === 'high' 
                    ? 'text-red-700 dark:text-red-300' 
                    : fundData.sustainabilityMetrics.riskLevel === 'medium'
                    ? 'text-yellow-700 dark:text-yellow-300'
                    : 'text-green-700 dark:text-green-300'
                }`}>
                  {t('fund.breakdown.fundsSufficiency')}
                </span>
                <span className={`text-sm font-bold ${
                  fundData.sustainabilityMetrics.riskLevel === 'high' 
                    ? 'text-red-700 dark:text-red-300' 
                    : fundData.sustainabilityMetrics.riskLevel === 'medium'
                    ? 'text-yellow-700 dark:text-yellow-300'
                    : 'text-green-700 dark:text-green-300'
                }`}>
                  {fundData.sustainabilityMetrics.fundsSufficiency.toFixed(1)} {t('fund.breakdown.months')}
                </span>
              </div>
              <p className={`text-xs ${
                fundData.sustainabilityMetrics.riskLevel === 'high' 
                  ? 'text-red-600 dark:text-red-400' 
                  : fundData.sustainabilityMetrics.riskLevel === 'medium'
                  ? 'text-yellow-600 dark:text-yellow-400'
                  : 'text-green-600 dark:text-green-400'
              }`}>
                {t(`fund.breakdown.riskLevel.${fundData.sustainabilityMetrics.riskLevel}`)}
              </p>
            </div>

            {/* Risk Assessment */}
            <div className="p-4 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg">
              <div className="text-center">
                <div className="text-2xl mb-2">
                  {fundData.sustainabilityMetrics.riskLevel === 'high' ? '⚠️' : 
                   fundData.sustainabilityMetrics.riskLevel === 'medium' ? '⚡' : '✅'}
                </div>
                <h4 className="font-medium text-gray-900 dark:text-white mb-1">
                  {t('fund.breakdown.riskAssessment')}
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {t(`fund.breakdown.riskRecommendation.${fundData.sustainabilityMetrics.riskLevel}`)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fund Performance Metrics and KPIs */}
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          {t('fund.performance.title')}
        </h2>

        {/* Key Performance Indicators */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Performance Score */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 border-indigo-500">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                {t('fund.performance.performanceScore')}
              </h3>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                fundData.performanceMetrics.rankings.overall === 'excellent' 
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                  : fundData.performanceMetrics.rankings.overall === 'good'
                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                  : fundData.performanceMetrics.rankings.overall === 'average'
                  ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                  : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
              }`}>
                {t(`fund.performance.rankings.${fundData.performanceMetrics.rankings.overall}`)}
              </span>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-indigo-600 dark:text-indigo-400 mb-2">
                {Math.round(fundData.performanceMetrics.kpis.performanceScore)}
              </div>
              <div className="text-gray-500 dark:text-gray-400 text-sm">
                {t('fund.performance.outOf100')}
              </div>
              <div className="mt-4 bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                <div 
                  className="bg-indigo-500 h-3 rounded-full transition-all duration-500"
                  style={{ width: `${fundData.performanceMetrics.kpis.performanceScore}%` }}
                ></div>
              </div>
            </div>
          </div>

          {/* ROI */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('fund.performance.roi')}
              </h3>
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {t('fund.performance.industryAvg')}: {fundData.performanceMetrics.benchmarks.industryAvgROI}%
                </span>
              </div>
            </div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {fundData.performanceMetrics.kpis.roi.toFixed(1)}%
            </div>
            <div className={`text-sm mt-1 ${
              fundData.performanceMetrics.kpis.roi > fundData.performanceMetrics.benchmarks.industryAvgROI
                ? 'text-green-600 dark:text-green-400'
                : 'text-red-600 dark:text-red-400'
            }`}>
              {fundData.performanceMetrics.kpis.roi > fundData.performanceMetrics.benchmarks.industryAvgROI
                ? t('fund.performance.comparison.aboveAverage')
                : t('fund.performance.comparison.belowAverage')
              }
            </div>
          </div>

          {/* Fund Efficiency */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('fund.performance.fundEfficiency')}
              </h3>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                fundData.performanceMetrics.rankings.efficiency === 'excellent' 
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                  : fundData.performanceMetrics.rankings.efficiency === 'good'
                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                  : fundData.performanceMetrics.rankings.efficiency === 'average'
                  ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                  : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
              }`}>
                {t(`fund.performance.rankings.${fundData.performanceMetrics.rankings.efficiency}`)}
              </span>
            </div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {fundData.performanceMetrics.kpis.fundEfficiency.toFixed(2)}x
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {t('fund.performance.revenuePerExpense')}
            </div>
          </div>

          {/* Growth Rate */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('fund.performance.growthRate')}
              </h3>
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {t('fund.performance.industryAvg')}: {fundData.performanceMetrics.benchmarks.industryAvgGrowthRate}%
                </span>
              </div>
            </div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {fundData.performanceMetrics.kpis.growthRate.toFixed(1)}%
            </div>
            <div className={`text-sm mt-1 ${
              fundData.performanceMetrics.kpis.growthRate > fundData.performanceMetrics.benchmarks.industryAvgGrowthRate
                ? 'text-green-600 dark:text-green-400'
                : 'text-red-600 dark:text-red-400'
            }`}>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                fundData.performanceMetrics.rankings.growth === 'excellent' 
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                  : fundData.performanceMetrics.rankings.growth === 'good'
                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                  : fundData.performanceMetrics.rankings.growth === 'average'
                  ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                  : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
              }`}>
                {t(`fund.performance.rankings.${fundData.performanceMetrics.rankings.growth}`)}
              </span>
            </div>
          </div>

          {/* Liquidity Ratio */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('fund.performance.liquidityRatio')}
              </h3>
            </div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {fundData.performanceMetrics.kpis.liquidityRatio.toFixed(1)}
            </div>
            <div className={`text-sm mt-1 ${
              fundData.performanceMetrics.kpis.liquidityRatio >= 3
                ? 'text-green-600 dark:text-green-400'
                : fundData.performanceMetrics.kpis.liquidityRatio >= 1
                ? 'text-yellow-600 dark:text-yellow-400'
                : 'text-red-600 dark:text-red-400'
            }`}>
              {fundData.performanceMetrics.kpis.liquidityRatio >= 3
                ? t('fund.performance.liquidityGood')
                : fundData.performanceMetrics.kpis.liquidityRatio >= 1
                ? t('fund.performance.liquidityFair')
                : t('fund.performance.liquidityPoor')
              }
            </div>
          </div>

          {/* Fund Turnover */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {t('fund.performance.fundTurnover')}
              </h3>
            </div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {fundData.performanceMetrics.kpis.fundTurnover.toFixed(2)}x
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {t('fund.performance.revenueVelocity')}
            </div>
          </div>
        </div>

        {/* Performance Benchmarks */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {t('fund.performance.benchmarkComparison')}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="text-3xl mb-2">📊</div>
              <h4 className="font-medium text-gray-900 dark:text-white">
                {t('fund.performance.profitability')}
              </h4>
              <div className="flex items-center justify-center gap-2 mt-2">
                <span className="text-lg font-bold text-gray-900 dark:text-white">
                  {fundData.profitMargin.toFixed(1)}%
                </span>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  vs {fundData.performanceMetrics.benchmarks.industryAvgProfitMargin}%
                </span>
              </div>
              <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium mt-1 ${
                fundData.performanceMetrics.rankings.profitability === 'excellent' 
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                  : fundData.performanceMetrics.rankings.profitability === 'good'
                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                  : fundData.performanceMetrics.rankings.profitability === 'average'
                  ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                  : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
              }`}>
                {t(`fund.performance.rankings.${fundData.performanceMetrics.rankings.profitability}`)}
              </span>
            </div>
            
            <div className="text-center">
              <div className="text-3xl mb-2">🚀</div>
              <h4 className="font-medium text-gray-900 dark:text-white">
                {t('fund.performance.growth')}
              </h4>
              <div className="flex items-center justify-center gap-2 mt-2">
                <span className="text-lg font-bold text-gray-900 dark:text-white">
                  {fundData.performanceMetrics.kpis.growthRate.toFixed(1)}%
                </span>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  vs {fundData.performanceMetrics.benchmarks.industryAvgGrowthRate}%
                </span>
              </div>
              <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium mt-1 ${
                fundData.performanceMetrics.rankings.growth === 'excellent' 
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                  : fundData.performanceMetrics.rankings.growth === 'good'
                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                  : fundData.performanceMetrics.rankings.growth === 'average'
                  ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                  : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
              }`}>
                {t(`fund.performance.rankings.${fundData.performanceMetrics.rankings.growth}`)}
              </span>
            </div>
            
            <div className="text-center">
              <div className="text-3xl mb-2">⚡</div>
              <h4 className="font-medium text-gray-900 dark:text-white">
                {t('fund.performance.efficiency')}
              </h4>
              <div className="flex items-center justify-center gap-2 mt-2">
                <span className="text-lg font-bold text-gray-900 dark:text-white">
                  {fundData.performanceMetrics.kpis.fundEfficiency.toFixed(2)}x
                </span>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {t('fund.performance.ratio')}
                </span>
              </div>
              <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium mt-1 ${
                fundData.performanceMetrics.rankings.efficiency === 'excellent' 
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                  : fundData.performanceMetrics.rankings.efficiency === 'good'
                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                  : fundData.performanceMetrics.rankings.efficiency === 'average'
                  ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                  : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
              }`}>
                {t(`fund.performance.rankings.${fundData.performanceMetrics.rankings.efficiency}`)}
              </span>
            </div>
          </div>
        </div>

        {/* Performance Insights */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl shadow-lg p-6 border border-blue-200 dark:border-blue-800">
          <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-100 mb-4">
            {t('fund.performance.insights.title')}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h4 className="font-medium text-blue-800 dark:text-blue-200">
                {t('fund.performance.insights.strengths')}
              </h4>
              <ul className="space-y-1 text-sm text-blue-700 dark:text-blue-300">
                {fundData.performanceMetrics.rankings.growth === 'excellent' || fundData.performanceMetrics.rankings.growth === 'good' ? (
                  <li className="flex items-center gap-2">
                    <span className="text-green-500">✓</span>
                    {t('fund.performance.insights.strongGrowth')}
                  </li>
                ) : null}
                {fundData.performanceMetrics.rankings.profitability === 'excellent' || fundData.performanceMetrics.rankings.profitability === 'good' ? (
                  <li className="flex items-center gap-2">
                    <span className="text-green-500">✓</span>
                    {t('fund.performance.insights.healthyProfitability')}
                  </li>
                ) : null}
                {fundData.performanceMetrics.kpis.liquidityRatio >= 3 ? (
                  <li className="flex items-center gap-2">
                    <span className="text-green-500">✓</span>
                    {t('fund.performance.insights.strongLiquidity')}
                  </li>
                ) : null}
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium text-blue-800 dark:text-blue-200">
                {t('fund.performance.insights.improvements')}
              </h4>
              <ul className="space-y-1 text-sm text-blue-700 dark:text-blue-300">
                {fundData.performanceMetrics.rankings.efficiency === 'poor' || fundData.performanceMetrics.rankings.efficiency === 'average' ? (
                  <li className="flex items-center gap-2">
                    <span className="text-yellow-500">⚠</span>
                    {t('fund.performance.insights.improveEfficiency')}
                  </li>
                ) : null}
                {fundData.performanceMetrics.kpis.liquidityRatio < 2 ? (
                  <li className="flex items-center gap-2">
                    <span className="text-yellow-500">⚠</span>
                    {t('fund.performance.insights.buildReserves')}
                  </li>
                ) : null}
                {fundData.performanceMetrics.kpis.roi < fundData.performanceMetrics.benchmarks.industryAvgROI ? (
                  <li className="flex items-center gap-2">
                    <span className="text-yellow-500">⚠</span>
                    {t('fund.performance.insights.enhanceROI')}
                  </li>
                ) : null}
              </ul>
            </div>
                     </div>
         </div>
       </div>

       {/* Fund Utilization Recommendations */}
       <div className="space-y-6">
         <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
           {t('fund.utilization.title')}
         </h2>

         {/* Strategic Recommendations */}
         {fundData.utilizationRecommendations.strategic.length > 0 && (
           <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
             <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
               <span className="text-2xl">🎯</span>
               {t('fund.utilization.strategic.title')}
             </h3>
             <div className="space-y-4">
               {fundData.utilizationRecommendations.strategic.map((rec, index) => (
                 <div key={index} className={`p-4 rounded-lg border-l-4 ${
                   rec.priority === 'high' 
                     ? 'bg-red-50 dark:bg-red-900/20 border-red-500'
                     : rec.priority === 'medium'
                     ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-500'
                     : 'bg-blue-50 dark:bg-blue-900/20 border-blue-500'
                 }`}>
                   <div className="flex justify-between items-start mb-3">
                     <h4 className={`font-semibold ${
                       rec.priority === 'high'
                         ? 'text-red-800 dark:text-red-200'
                         : rec.priority === 'medium'
                         ? 'text-yellow-800 dark:text-yellow-200'
                         : 'text-blue-800 dark:text-blue-200'
                     }`}>
                       {rec.title}
                     </h4>
                     <div className="flex items-center gap-2">
                       <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                         rec.priority === 'high'
                           ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                           : rec.priority === 'medium'
                           ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                           : 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                       }`}>
                         {t(`fund.utilization.priority.${rec.priority}`)}
                       </span>
                       <span className="text-xs text-gray-500 dark:text-gray-400">
                         {rec.timeline}
                       </span>
                     </div>
                   </div>
                   <p className={`text-sm mb-2 ${
                     rec.priority === 'high'
                       ? 'text-red-700 dark:text-red-300'
                       : rec.priority === 'medium'
                       ? 'text-yellow-700 dark:text-yellow-300'
                       : 'text-blue-700 dark:text-blue-300'
                   }`}>
                     {rec.description}
                   </p>
                   <p className={`text-sm mb-3 ${
                     rec.priority === 'high'
                       ? 'text-red-600 dark:text-red-400'
                       : rec.priority === 'medium'
                       ? 'text-yellow-600 dark:text-yellow-400'
                       : 'text-blue-600 dark:text-blue-400'
                   }`}>
                     <strong>{t('fund.utilization.action')}:</strong> {rec.action}
                   </p>
                   <div className="flex justify-between items-center text-xs">
                     <span className={`${
                       rec.priority === 'high'
                         ? 'text-red-500 dark:text-red-400'
                         : rec.priority === 'medium'
                         ? 'text-yellow-500 dark:text-yellow-400'
                         : 'text-blue-500 dark:text-blue-400'
                     }`}>
                       <strong>{t('fund.utilization.expectedImpact')}:</strong> {rec.expectedImpact}
                     </span>
                     <span className="text-gray-500 dark:text-gray-400">
                       <strong>{t('fund.utilization.investment')}:</strong> {formatCurrencySync(rec.investmentRange[0])} - {formatCurrencySync(rec.investmentRange[1])}
                     </span>
                   </div>
                 </div>
               ))}
             </div>
           </div>
         )}

         {/* Tactical and Seasonal Recommendations Grid */}
         <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
           {/* Tactical Recommendations */}
           {fundData.utilizationRecommendations.tactical.length > 0 && (
             <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
               <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                 <span className="text-2xl">⚡</span>
                 {t('fund.utilization.tactical.title')}
               </h3>
               <div className="space-y-3">
                 {fundData.utilizationRecommendations.tactical.map((rec, index) => (
                   <div key={index} className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-700">
                     <div className="flex justify-between items-start mb-2">
                       <h4 className="font-medium text-purple-800 dark:text-purple-200 text-sm">
                         {rec.title}
                       </h4>
                       <span className="text-xs text-purple-600 dark:text-purple-400">
                         {rec.timeline}
                       </span>
                     </div>
                     <p className="text-xs text-purple-700 dark:text-purple-300 mb-2">
                       {rec.action}
                     </p>
                     <div className="text-xs text-purple-600 dark:text-purple-400">
                       <strong>{t('fund.utilization.investment')}:</strong> {formatCurrencySync(rec.investmentRange[0])} - {formatCurrencySync(rec.investmentRange[1])}
                     </div>
                   </div>
                 ))}
               </div>
             </div>
           )}

           {/* Seasonal Recommendations */}
           {fundData.utilizationRecommendations.seasonal.length > 0 && (
             <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
               <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                 <span className="text-2xl">🌟</span>
                 {t('fund.utilization.seasonal.title')}
               </h3>
               <div className="space-y-3">
                 {fundData.utilizationRecommendations.seasonal.map((rec, index) => (
                   <div key={index} className="p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-700">
                     <div className="flex justify-between items-start mb-2">
                       <h4 className="font-medium text-orange-800 dark:text-orange-200 text-sm">
                         {rec.title}
                       </h4>
                       <span className="text-xs text-orange-600 dark:text-orange-400">
                         {rec.timeline}
                       </span>
                     </div>
                     <p className="text-xs text-orange-700 dark:text-orange-300 mb-2">
                       {rec.action}
                     </p>
                     <div className="text-xs text-orange-600 dark:text-orange-400">
                       <strong>{t('fund.utilization.investment')}:</strong> {formatCurrencySync(rec.investmentRange[0])} - {formatCurrencySync(rec.investmentRange[1])}
                     </div>
                   </div>
                 ))}
               </div>
             </div>
           )}
         </div>

         {/* Risk Management & Growth Opportunities */}
         <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
           {/* Risk Management */}
           {fundData.utilizationRecommendations.riskManagement.length > 0 && (
             <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
               <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                 <span className="text-2xl">🛡️</span>
                 {t('fund.utilization.riskManagement.title')}
               </h3>
               <div className="space-y-3">
                 {fundData.utilizationRecommendations.riskManagement.map((rec, index) => (
                   <div key={index} className={`p-3 rounded-lg border ${
                     rec.priority === 'critical'
                       ? 'bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-700'
                       : 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-300 dark:border-yellow-700'
                   }`}>
                     <div className="flex justify-between items-start mb-2">
                       <h4 className={`font-medium text-sm ${
                         rec.priority === 'critical'
                           ? 'text-red-800 dark:text-red-200'
                           : 'text-yellow-800 dark:text-yellow-200'
                       }`}>
                         {rec.title}
                       </h4>
                       <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                         rec.priority === 'critical'
                           ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                           : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                       }`}>
                         {t(`fund.utilization.priority.${rec.priority}`)}
                       </span>
                     </div>
                     <p className={`text-xs mb-2 ${
                       rec.priority === 'critical'
                         ? 'text-red-700 dark:text-red-300'
                         : 'text-yellow-700 dark:text-yellow-300'
                     }`}>
                       {rec.action}
                     </p>
                     <div className={`text-xs ${
                       rec.priority === 'critical'
                         ? 'text-red-600 dark:text-red-400'
                         : 'text-yellow-600 dark:text-yellow-400'
                     }`}>
                       <strong>{t('fund.utilization.expectedImpact')}:</strong> {rec.expectedImpact}
                     </div>
                   </div>
                 ))}
               </div>
             </div>
           )}

           {/* Growth Opportunities */}
           {fundData.utilizationRecommendations.growthOpportunities.length > 0 && (
             <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
               <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                 <span className="text-2xl">🚀</span>
                 {t('fund.utilization.growthOpportunities.title')}
               </h3>
               <div className="space-y-3">
                 {fundData.utilizationRecommendations.growthOpportunities.map((rec, index) => (
                   <div key={index} className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-700">
                     <div className="flex justify-between items-start mb-2">
                       <h4 className="font-medium text-green-800 dark:text-green-200 text-sm">
                         {rec.title}
                       </h4>
                       <span className="text-xs text-green-600 dark:text-green-400">
                         {rec.timeline}
                       </span>
                     </div>
                     <p className="text-xs text-green-700 dark:text-green-300 mb-2">
                       {rec.action}
                     </p>
                     <div className="flex justify-between items-center text-xs">
                       <span className="text-green-600 dark:text-green-400">
                         <strong>{t('fund.utilization.expectedImpact')}:</strong> {rec.expectedImpact}
                       </span>
                       <span className="text-green-500 dark:text-green-400">
                         {formatCurrencySync(rec.investmentRange[0])} - {formatCurrencySync(rec.investmentRange[1])}
                       </span>
                     </div>
                   </div>
                 ))}
               </div>
             </div>
           )}
         </div>

         {/* Utilization Summary */}
         <div className="bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 rounded-xl shadow-lg p-6 border border-indigo-200 dark:border-indigo-800">
           <h3 className="text-lg font-semibold text-indigo-900 dark:text-indigo-100 mb-4">
             {t('fund.utilization.summary.title')}
           </h3>
           <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
             <div className="text-center">
               <div className="text-3xl mb-2">💡</div>
               <h4 className="font-medium text-indigo-800 dark:text-indigo-200">
                 {t('fund.utilization.summary.optimalAllocation')}
               </h4>
               <p className="text-sm text-indigo-700 dark:text-indigo-300 mt-1">
                 {fundData.utilizationRecommendations.strategic.length + 
                  fundData.utilizationRecommendations.tactical.length} {t('fund.utilization.summary.activeRecommendations')}
               </p>
             </div>
             
             <div className="text-center">
               <div className="text-3xl mb-2">⏰</div>
               <h4 className="font-medium text-indigo-800 dark:text-indigo-200">
                 {t('fund.utilization.summary.priorityActions')}
               </h4>
               <p className="text-sm text-indigo-700 dark:text-indigo-300 mt-1">
                 {[...fundData.utilizationRecommendations.strategic, 
                   ...fundData.utilizationRecommendations.tactical,
                   ...fundData.utilizationRecommendations.riskManagement]
                   .filter(rec => rec.priority === 'high' || rec.priority === 'critical').length} {t('fund.utilization.summary.urgentItems')}
               </p>
             </div>
             
             <div className="text-center">
               <div className="text-3xl mb-2">📈</div>
               <h4 className="font-medium text-indigo-800 dark:text-indigo-200">
                 {t('fund.utilization.summary.growthPotential')}
               </h4>
               <p className="text-sm text-indigo-700 dark:text-indigo-300 mt-1">
                 {fundData.utilizationRecommendations.growthOpportunities.length} {t('fund.utilization.summary.opportunities')}
               </p>
             </div>
           </div>
         </div>

         {/* Cash Flow Forecasting */}
         <div className="space-y-6">
           <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
             {t('fund.cashFlow.title')}
           </h2>

           {/* Forecasting Assumptions */}
           <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
             <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
               <span className="text-2xl">📊</span>
               {t('fund.cashFlow.assumptions.title')}
             </h3>
             <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
               <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                 <div className="text-sm text-blue-600 dark:text-blue-400 font-medium mb-1">
                   {t('fund.cashFlow.assumptions.revenueGrowth')}
                 </div>
                 <div className="text-xl font-bold text-blue-800 dark:text-blue-200">
                   {fundData.cashFlowForecast.assumptions.revenueGrowth.toFixed(1)}%
                 </div>
               </div>
               <div className="text-center p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                 <div className="text-sm text-red-600 dark:text-red-400 font-medium mb-1">
                   {t('fund.cashFlow.assumptions.costInflation')}
                 </div>
                 <div className="text-xl font-bold text-red-800 dark:text-red-200">
                   {fundData.cashFlowForecast.assumptions.costInflation.toFixed(1)}%
                 </div>
               </div>
               <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                 <div className="text-sm text-green-600 dark:text-green-400 font-medium mb-1">
                   {t('fund.cashFlow.assumptions.seasonalityFactor')}
                 </div>
                 <div className="text-xl font-bold text-green-800 dark:text-green-200">
                   {fundData.cashFlowForecast.assumptions.seasonalityFactor.toFixed(2)}x
                 </div>
               </div>
               <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                 <div className="text-sm text-purple-600 dark:text-purple-400 font-medium mb-1">
                   {t('fund.cashFlow.assumptions.marketConditions')}
                 </div>
                 <div className="text-xl font-bold text-purple-800 dark:text-purple-200">
                   {t(`fund.performance.rankings.${fundData.cashFlowForecast.assumptions.marketConditions}`)}
                 </div>
               </div>
             </div>
           </div>

           {/* Fund Trend Insight */}
           <div className={`bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-l-4 ${
             fundData.cashFlowForecast.insights.fundTrend === 'growing' 
               ? 'border-green-500' 
               : fundData.cashFlowForecast.insights.fundTrend === 'declining'
               ? 'border-red-500'
               : 'border-blue-500'
           }`}>
             <h3 className={`text-lg font-semibold mb-3 flex items-center gap-2 ${
               fundData.cashFlowForecast.insights.fundTrend === 'growing' 
                 ? 'text-green-800 dark:text-green-200' 
                 : fundData.cashFlowForecast.insights.fundTrend === 'declining'
                 ? 'text-red-800 dark:text-red-200'
                 : 'text-blue-800 dark:text-blue-200'
             }`}>
               <span className="text-2xl">
                 {fundData.cashFlowForecast.insights.fundTrend === 'growing' ? '📈' : 
                  fundData.cashFlowForecast.insights.fundTrend === 'declining' ? '📉' : '📊'}
               </span>
               {t('fund.cashFlow.insights.fundTrend')}: {t(`fund.cashFlow.trends.${fundData.cashFlowForecast.insights.fundTrend}`)}
             </h3>
             <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
               <div className="text-center">
                 <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                   {t('fund.cashFlow.scenarios.conservative')}
                 </div>
                 <div className="text-lg font-bold text-orange-600 dark:text-orange-400">
                   {formatCurrencySync(fundData.cashFlowForecast.scenarios.conservative[11]?.cumulativeFund || 0)}
                 </div>
               </div>
               <div className="text-center">
                 <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                   {t('fund.cashFlow.scenarios.realistic')}
                 </div>
                 <div className="text-lg font-bold text-blue-600 dark:text-blue-400">
                   {formatCurrencySync(fundData.cashFlowForecast.scenarios.realistic[11]?.cumulativeFund || 0)}
                 </div>
               </div>
               <div className="text-center">
                 <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                   {t('fund.cashFlow.scenarios.optimistic')}
                 </div>
                 <div className="text-lg font-bold text-green-600 dark:text-green-400">
                   {formatCurrencySync(fundData.cashFlowForecast.scenarios.optimistic[11]?.cumulativeFund || 0)}
                 </div>
               </div>
             </div>
           </div>

           {/* Risk Periods and Opportunities */}
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
             {/* Risk Periods */}
             {fundData.cashFlowForecast.insights.riskPeriods.length > 0 && (
               <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
                 <h3 className="text-lg font-semibold text-red-800 dark:text-red-200 mb-4 flex items-center gap-2">
                   <span className="text-2xl">⚠️</span>
                   {t('fund.cashFlow.riskPeriods.title')}
                 </h3>
                 <div className="space-y-3">
                   {fundData.cashFlowForecast.insights.riskPeriods.map((risk, index) => (
                     <div key={index} className={`p-3 rounded-lg border ${
                       risk.severity === 'critical'
                         ? 'bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-700'
                         : 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-300 dark:border-yellow-700'
                     }`}>
                       <div className="flex justify-between items-start mb-2">
                         <span className={`font-medium ${
                           risk.severity === 'critical'
                             ? 'text-red-800 dark:text-red-200'
                             : 'text-yellow-800 dark:text-yellow-200'
                         }`}>
                           {risk.month}
                         </span>
                         <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                           risk.severity === 'critical'
                             ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                             : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                         }`}>
                           {t(`fund.cashFlow.riskPeriods.severity.${risk.severity}`)}
                         </span>
                       </div>
                       <p className={`text-sm mb-1 ${
                         risk.severity === 'critical'
                           ? 'text-red-700 dark:text-red-300'
                           : 'text-yellow-700 dark:text-yellow-300'
                       }`}>
                         {risk.description}
                       </p>
                       <div className={`text-xs ${
                         risk.severity === 'critical'
                           ? 'text-red-600 dark:text-red-400'
                           : 'text-yellow-600 dark:text-yellow-400'
                       }`}>
                         {t('fund.cashFlow.riskPeriods.fundLevel')}: {formatCurrencySync(risk.fundLevel)}
                       </div>
                     </div>
                   ))}
                 </div>
               </div>
             )}

             {/* Growth Opportunities */}
             {fundData.cashFlowForecast.insights.opportunities.length > 0 && (
               <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
                 <h3 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-4 flex items-center gap-2">
                   <span className="text-2xl">🚀</span>
                   {t('fund.cashFlow.opportunities.title')}
                 </h3>
                 <div className="space-y-3">
                   {fundData.cashFlowForecast.insights.opportunities.map((opportunity, index) => (
                     <div key={index} className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-300 dark:border-green-700">
                       <div className="flex justify-between items-start mb-2">
                         <span className="font-medium text-green-800 dark:text-green-200">
                           {opportunity.month}
                         </span>
                         <span className="text-xs text-green-600 dark:text-green-400">
                           {formatCurrencySync(opportunity.excessFunds)} {t('fund.cashFlow.opportunities.excess')}
                         </span>
                       </div>
                       <p className="text-sm text-green-700 dark:text-green-300 mb-1">
                         {opportunity.description}
                       </p>
                       <div className="text-xs text-green-600 dark:text-green-400">
                         {t('fund.cashFlow.opportunities.fundLevel')}: {formatCurrencySync(opportunity.fundLevel)}
                       </div>
                     </div>
                   ))}
                 </div>
               </div>
             )}
           </div>

           {/* Forecast Recommendations */}
           {fundData.cashFlowForecast.insights.recommendations.length > 0 && (
             <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
               <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                 <span className="text-2xl">💡</span>
                 {t('fund.cashFlow.recommendations.title')}
               </h3>
               <div className="space-y-4">
                 {fundData.cashFlowForecast.insights.recommendations.map((rec, index) => (
                   <div key={index} className={`p-4 rounded-lg border-l-4 ${
                     rec.priority === 'critical' 
                       ? 'bg-red-50 dark:bg-red-900/20 border-red-500'
                       : rec.priority === 'high'
                       ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-500'
                       : 'bg-blue-50 dark:bg-blue-900/20 border-blue-500'
                   }`}>
                     <div className="flex justify-between items-start mb-3">
                       <h4 className={`font-semibold ${
                         rec.priority === 'critical'
                           ? 'text-red-800 dark:text-red-200'
                           : rec.priority === 'high'
                           ? 'text-orange-800 dark:text-orange-200'
                           : 'text-blue-800 dark:text-blue-200'
                       }`}>
                         {rec.title}
                       </h4>
                       <div className="flex items-center gap-2">
                         <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                           rec.priority === 'critical'
                             ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                             : rec.priority === 'high'
                             ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300'
                             : 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                         }`}>
                           {t(`fund.utilization.priority.${rec.priority}`)}
                         </span>
                         <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                           rec.type === 'urgent'
                             ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                             : rec.type === 'growth'
                             ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                             : rec.type === 'seasonal'
                             ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300'
                             : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
                         }`}>
                           {t(`fund.cashFlow.recommendations.types.${rec.type}`)}
                         </span>
                       </div>
                     </div>
                     <p className={`text-sm mb-2 ${
                       rec.priority === 'critical'
                         ? 'text-red-700 dark:text-red-300'
                         : rec.priority === 'high'
                         ? 'text-orange-700 dark:text-orange-300'
                         : 'text-blue-700 dark:text-blue-300'
                     }`}>
                       {rec.description}
                     </p>
                     <p className={`text-sm font-medium ${
                       rec.priority === 'critical'
                         ? 'text-red-600 dark:text-red-400'
                         : rec.priority === 'high'
                         ? 'text-orange-600 dark:text-orange-400'
                         : 'text-blue-600 dark:text-blue-400'
                     }`}>
                       <strong>{t('fund.utilization.action')}:</strong> {rec.action}
                     </p>
                   </div>
                 ))}
               </div>
             </div>
           )}

           {/* 12-Month Projection Table */}
           <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
             <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
               <span className="text-2xl">📅</span>
               {t('fund.cashFlow.projectionTable.title')}
             </h3>
             <div className="overflow-x-auto">
               <table className="w-full text-sm">
                 <thead className="bg-gray-50 dark:bg-gray-700">
                   <tr>
                     <th className="px-4 py-3 text-left font-medium text-gray-900 dark:text-gray-100">
                       {t('fund.cashFlow.projectionTable.month')}
                     </th>
                     <th className="px-4 py-3 text-right font-medium text-gray-900 dark:text-gray-100">
                       {t('fund.cashFlow.projectionTable.revenue')}
                     </th>
                     <th className="px-4 py-3 text-right font-medium text-gray-900 dark:text-gray-100">
                       {t('fund.cashFlow.projectionTable.expenses')}
                     </th>
                     <th className="px-4 py-3 text-right font-medium text-gray-900 dark:text-gray-100">
                       {t('fund.cashFlow.projectionTable.netFlow')}
                     </th>
                     <th className="px-4 py-3 text-right font-medium text-gray-900 dark:text-gray-100">
                       {t('fund.cashFlow.projectionTable.cumulativeFund')}
                     </th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-gray-200 dark:divide-gray-600">
                   {fundData.cashFlowForecast.projections.slice(0, 6).map((projection, index) => (
                     <tr key={index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                       <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">
                         {projection.monthName}
                       </td>
                       <td className="px-4 py-3 text-right text-green-600 dark:text-green-400">
                         {formatCurrencySync(projection.projectedRevenue)}
                       </td>
                       <td className="px-4 py-3 text-right text-red-600 dark:text-red-400">
                         {formatCurrencySync(projection.projectedExpenses)}
                       </td>
                       <td className={`px-4 py-3 text-right font-medium ${
                         projection.netCashFlow >= 0 
                           ? 'text-green-600 dark:text-green-400' 
                           : 'text-red-600 dark:text-red-400'
                       }`}>
                         {formatCurrencySync(projection.netCashFlow)}
                       </td>
                       <td className={`px-4 py-3 text-right font-bold ${
                         projection.cumulativeFund >= fundData.netFund 
                           ? 'text-blue-600 dark:text-blue-400' 
                           : 'text-orange-600 dark:text-orange-400'
                       }`}>
                         {formatCurrencySync(projection.cumulativeFund)}
                       </td>
                     </tr>
                   ))}
                 </tbody>
               </table>
               
               {fundData.cashFlowForecast.projections.length > 6 && (
                 <div className="mt-4 text-center">
                   <button className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200 font-medium text-sm">
                     {t('fund.cashFlow.projectionTable.showAll')} ({fundData.cashFlowForecast.projections.length - 6} {t('fund.cashFlow.projectionTable.moreMonths')})
                   </button>
                 </div>
               )}
             </div>
           </div>
         </div>
       </div>
     </div>
   );
};

export default FundPage; 