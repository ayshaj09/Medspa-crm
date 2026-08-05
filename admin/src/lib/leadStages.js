// Mirrors backend/models/Deal.js DEAL_STAGE_VALUES.
export const LEAD_STAGES = [
  'new_lead',
  'contacted',
  'consultation_scheduled',
  'proposal_sent',
  'won',
  'lost',
];

export const STAGE_LABELS = {
  new_lead: 'New Lead',
  contacted: 'Contacted',
  consultation_scheduled: 'Consultation Scheduled',
  proposal_sent: 'Proposal Sent',
  won: 'Won',
  lost: 'Lost',
};

export const STAGE_TONE = {
  new_lead: 'info',
  contacted: 'warning',
  consultation_scheduled: 'warning',
  proposal_sent: 'warning',
  won: 'success',
  lost: 'danger',
};
