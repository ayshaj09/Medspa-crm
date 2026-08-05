export const kpis = {
  totalRevenue: 128450,
  activeLeads: 87,
  conversionRate: 34.2,
  bouncedEmailRate: 2.1,
};

export const revenueTrend = [
  { month: 'Feb', revenue: 14200, campaignSpend: 3100 },
  { month: 'Mar', revenue: 16800, campaignSpend: 3400 },
  { month: 'Apr', revenue: 15100, campaignSpend: 2900 },
  { month: 'May', revenue: 19200, campaignSpend: 4200 },
  { month: 'Jun', revenue: 21800, campaignSpend: 4600 },
  { month: 'Jul', revenue: 24950, campaignSpend: 5100 },
  { month: 'Aug', revenue: 28400, campaignSpend: 5600 },
];

export const emailMetrics = {
  sent: 12480,
  opened: 6912,
  clicked: 1870,
  bouncedRate: 2.1,
};

export const hardBouncedEmails = [
  'invalid.address@nomail.com',
  'closed.inbox@example.org',
  'typo@gnail.com',
];

export const campaigns = [
  { id: 'C-1', name: 'Post-Botox Follow-Up', trigger: 'Appointment completed', active: true, sent: 342 },
  { id: 'C-2', name: 'Dormant Patient Re-engagement', trigger: 'No visit in 90 days', active: true, sent: 210 },
  { id: 'C-3', name: 'New Lead Welcome Series', trigger: 'Lead created', active: true, sent: 587 },
  { id: 'C-4', name: 'Birthday Offer', trigger: 'Patient birthday', active: false, sent: 96 },
  { id: 'C-5', name: 'Consultation No-Show Recovery', trigger: 'Missed appointment', active: false, sent: 41 },
];
