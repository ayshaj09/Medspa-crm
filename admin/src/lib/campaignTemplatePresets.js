// Custom starter layouts for the drag-and-drop email builder (Campaign
// Templates tab), replacing the reference component's generic
// Modern/Elegant/Bold/Minimal/Payment/Welcome defaults with ones built for
// this app: real medspa use cases, the app's actual rosegold/champagne/sage
// palette, and merge tags that match what backend/services/mergeTagService.js
// actually renders ({{patient.firstName}}, {{clinic.name}}, {{appointment.date}}).
// Shape matches EmailTemplateBuilder's own DEFAULT_PRESETS exactly:
// { label, desc, preview, blocks: () => [...] }.

export const CAMPAIGN_BLOCK_PRESETS = [
  {
    label: 'Champagne Welcome',
    desc: 'New lead welcome, warm & elegant',
    preview: 'linear-gradient(180deg, #F3EEE3 30%, #fff 30%)',
    blocks: () => [
      { type: 'header', title: '{{clinic.name}}', subtitle: '', bgColor: '#F3EEE3', textColor: '#1A1A1A', align: 'center' },
      { type: 'heading', content: 'Welcome to the Glow', fontSize: 24, color: '#9C5A63', bgColor: 'transparent', align: 'center', fontWeight: 'bold' },
      { type: 'text', content: 'Hi {{patient.firstName}},\n\nThank you for your interest in {{clinic.name}}! We’re so glad you’re here. A member of our team will be in touch shortly to help you book your first visit.', fontSize: 15, color: '#3F3F3F', bgColor: 'transparent', align: 'left' },
      { type: 'button', label: 'Book a Consultation', url: '#', bgColor: '#B76E79', textColor: '#ffffff', align: 'center', borderRadius: 999 },
      { type: 'spacer', height: 16 },
      { type: 'divider', color: '#EAE1CF', thickness: 1 },
      { type: 'footer', content: '© {{clinic.name}}. All rights reserved.', links: '', bgColor: '#F9F6F0', textColor: '#6B6B6B', align: 'center' },
    ],
  },
  {
    label: 'Sage Recovery',
    desc: 'Post-treatment follow-up, calm & clean',
    preview: 'linear-gradient(180deg, #D9EBDD 30%, #fff 30%)',
    blocks: () => [
      { type: 'header', title: '{{clinic.name}}', subtitle: '', bgColor: '#D9EBDD', textColor: '#2F6F52', align: 'center' },
      { type: 'heading', content: 'How Are You Feeling?', fontSize: 22, color: '#1A1A1A', bgColor: 'transparent', align: 'left', fontWeight: 'bold' },
      { type: 'text', content: 'Hi {{patient.firstName}},\n\nWe hope you’re loving your results! It’s been a little while since your visit, and we wanted to check in.\n\nIf you have any questions about aftercare, or you’re ready to book your next appointment, we’re here to help.', fontSize: 15, color: '#3F3F3F', bgColor: 'transparent', align: 'left' },
      { type: 'button', label: 'Book Your Next Visit', url: '#', bgColor: '#3F8F5F', textColor: '#ffffff', align: 'left', borderRadius: 8 },
      { type: 'spacer', height: 20 },
      { type: 'text', content: 'Questions? Just reply to this email.', fontSize: 12, color: '#94908A', bgColor: 'transparent', align: 'left' },
    ],
  },
  {
    label: 'Rosegold Offer',
    desc: 'Limited-time promo, bold & attention-grabbing',
    preview: 'linear-gradient(180deg, #B76E79 30%, #fff 30%)',
    blocks: () => [
      { type: 'header', title: 'Special Offer', subtitle: '', bgColor: '#B76E79', textColor: '#ffffff', align: 'center' },
      { type: 'heading', content: '20% Off This Week Only', fontSize: 26, color: '#1A1A1A', bgColor: 'transparent', align: 'center', fontWeight: 'bold' },
      { type: 'text', content: 'Hi {{patient.firstName}},\n\nFor a limited time, {{clinic.name}} is offering an exclusive deal on select treatments. Don’t miss your chance to save.', fontSize: 15, color: '#3F3F3F', bgColor: 'transparent', align: 'center' },
      { type: 'button', label: 'Claim Your Offer', url: '#', bgColor: '#9C5A63', textColor: '#ffffff', align: 'center', borderRadius: 999 },
      { type: 'divider', color: '#F5DED8', thickness: 2 },
      { type: 'text', content: 'Offer valid through the end of the month.', fontSize: 12, color: '#94908A', bgColor: 'transparent', align: 'center' },
    ],
  },
  {
    label: 'Minimal Reminder',
    desc: 'Appointment reminder, quick & no-frills',
    preview: 'linear-gradient(180deg, #fff 100%, #fff 100%)',
    blocks: () => [
      { type: 'spacer', height: 28 },
      { type: 'heading', content: 'See You Soon, {{patient.firstName}}', fontSize: 22, color: '#1A1A1A', bgColor: 'transparent', align: 'left', fontWeight: 'bold' },
      { type: 'text', content: 'This is a quick reminder about your upcoming appointment at {{clinic.name}} on {{appointment.date}}.\n\nIf you need to reschedule, just give us a call.', fontSize: 15, color: '#3F3F3F', bgColor: 'transparent', align: 'left' },
      { type: 'spacer', height: 12 },
      { type: 'divider', color: '#EAE1CF', thickness: 1 },
      { type: 'footer', content: '{{clinic.name}}', links: '', bgColor: 'transparent', textColor: '#94908A', align: 'left' },
    ],
  },
  {
    label: 'Editorial Update',
    desc: 'Newsletter, dark serif header',
    preview: 'linear-gradient(180deg, #1A1A1A 35%, #fff 35%)',
    blocks: () => [
      { type: 'header', title: '{{clinic.name}}', subtitle: '', bgColor: '#1A1A1A', textColor: '#F9F6F0', align: 'center' },
      { type: 'heading', content: 'This Month’s Highlights', fontSize: 26, color: '#1A1A1A', bgColor: 'transparent', align: 'left', fontWeight: 'bold' },
      { type: 'text', content: 'Hi {{patient.firstName}},\n\nHere’s what’s new at {{clinic.name}} this month — new treatments, tips, and a few things we think you’ll love.', fontSize: 15, color: '#3F3F3F', bgColor: 'transparent', align: 'left' },
      { type: 'button', label: 'Read More', url: '#', bgColor: '#1A1A1A', textColor: '#ffffff', align: 'left', borderRadius: 4 },
      { type: 'spacer', height: 16 },
      { type: 'footer', content: 'You’re receiving this because you’re part of our community.', links: '', bgColor: '#F9F6F0', textColor: '#6B6B6B', align: 'left' },
    ],
  },
  {
    label: 'Blush Win-Back',
    desc: 'Recall / re-engagement, soft & inviting',
    preview: 'linear-gradient(135deg, #F5DED8, #FBEAEE)',
    blocks: () => [
      { type: 'header', title: 'We Miss You', subtitle: '', bgColor: '#F5DED8', textColor: '#9C5A63', align: 'center' },
      { type: 'text', content: 'Hi {{patient.firstName}},\n\nIt’s been a while since your last visit to {{clinic.name}}, and we’d love to see you again!\n\nBook your next appointment and let’s keep that glow going.', fontSize: 15, color: '#3F3F3F', bgColor: 'transparent', align: 'center' },
      { type: 'button', label: 'Book Now', url: '#', bgColor: '#B76E79', textColor: '#ffffff', align: 'center', borderRadius: 999 },
      { type: 'spacer', height: 16 },
      { type: 'footer', content: '© {{clinic.name}}', links: '', bgColor: 'transparent', textColor: '#94908A', align: 'center' },
    ],
  },
];

export default CAMPAIGN_BLOCK_PRESETS;
