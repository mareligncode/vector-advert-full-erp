import api from './api';

export const ADVERTISING_PRODUCT_CATEGORIES = [
  { value: 'neon_light_custom', label: 'Custom Neon Light' },
  { value: 'backlit_lightbox', label: 'Backlit Lightbox' },
  { value: '3d_channel_letters_acrylic', label: '3D Channel Letters (Acrylic)' },
  { value: '3d_metal_halo_lit', label: '3D Metal Halo-Lit' },
  { value: 'pylon_totem_signage', label: 'Pylon / Totem Signage' },
  { value: 'wayfinding_directional', label: 'Wayfinding & Directional' },
  { value: 'billboard_large_format', label: 'Billboard / Large Format' },
  { value: 'vehicle_fleet_branding', label: 'Vehicle & Fleet Branding' },
  { value: 'acrylic_custom_displays', label: 'Acrylic Custom Displays' },
  { value: 'custom_architectural_fabrication', label: 'Custom Architectural Fabrication' }
];

export const LEAD_SOURCES = [
  { value: 'walk_in', label: 'Walk-In' },
  { value: 'direct_phone_call', label: 'Direct Phone Call' },
  { value: 'referral', label: 'Referral' },
  { value: 'website_inquiry', label: 'Website Inquiry' },
  { value: 'social_media_telegram', label: 'Telegram' },
  { value: 'social_media_facebook', label: 'Facebook' },
  { value: 'social_media_tiktok', label: 'TikTok' },
  { value: 'outdoor_advert_ad', label: 'Outdoor Advert Ad' },
  { value: 'tender_bidding', label: 'Tender / Bidding' },
  { value: 'exhibition_trade_fair', label: 'Exhibition / Trade Fair' },
  { value: 'cold_outreach', label: 'Cold Outreach' },
  { value: 'repeat_client', label: 'Repeat Client' }
];

export const LEAD_STATUSES = [
  'new',
  'contacted',
  'site_survey_scheduled',
  'measurement_taken',
  'estimation_in_progress',
  'quotation_sent',
  'negotiating',
  'won_converted',
  'lost',
  'disqualified'
];

export const CLIENT_TYPES = [
  { value: 'corporate', label: 'Corporate' },
  { value: 'individual', label: 'Individual' },
  { value: 'ngo', label: 'NGO' },
  { value: 'government', label: 'Government' },
  { value: 'advertising_agency', label: 'Advertising Agency' },
  { value: 'retailer_chain', label: 'Retailer Chain' },
  { value: 'hospitality', label: 'Hospitality' },
  { value: 'franchise', label: 'Franchise' }
];

export const INDUSTRIES = [
  'banking_finance',
  'hospitality_hotel_restaurant',
  'real_estate_construction',
  'telecommunications',
  'fmcg_beverage',
  'retail_supermarket',
  'healthcare_pharma',
  'automotive_dealership',
  'entertainment_nightlife',
  'education',
  'technology',
  'public_sector',
  'other'
];

export const FOLLOWUP_CHANNELS = [
  'phone_call',
  'in_person_meeting',
  'site_survey_visit',
  'telegram_whatsapp',
  'email',
  'quotation_presentation',
  'workshop_tour',
  'payment_collection_visit'
];

export const FOLLOWUP_ACTIONS = [
  'call_back',
  'schedule_site_survey',
  'send_revised_quote',
  'send_material_samples',
  'send_3d_render_mockup',
  'follow_up_deposit',
  'collect_withholding_tax_receipt',
  'contract_signing',
  'post_installation_check'
];

export const ADDIS_SUBCITIES = [
  'Bole',
  'Kirkos',
  'Yeka',
  'Lideta',
  'Nifas Silk-Lafto',
  'Arada',
  'Gulele',
  'Kolfe Keranio',
  'Akaki Kality',
  'Addis Ketema',
  'Lemi Kura'
];

export const ILLUMINATION_TYPES = [
  { value: 'front_lit', label: 'Front Lit (የፊት ብርሃን)' },
  { value: 'back_halo_lit', label: 'Back / Halo Lit (የጀርባ ሃሎ ብርሃን)' },
  { value: 'front_and_back_lit', label: 'Front & Back Lit (ሁለትዮሽ ብርሃን)' },
  { value: 'edge_lit', label: 'Edge Lit (የጠርዝ ብርሃን)' },
  { value: 'non_illuminated', label: 'Non-Illuminated (ያለ መብራት)' },
  { value: 'rgb_color_changing', label: 'RGB Color Changing (ቀለም የሚቀይር)' }
];

export const COMPANY_SCALE_OPTIONS = [
  { value: 'startup_sme', label: 'Startup / SME' },
  { value: 'mid_market', label: 'Mid-Market' },
  { value: 'large_enterprise', label: 'Large Enterprise' },
  { value: 'multinational', label: 'Multinational' },
  { value: 'government_institution', label: 'Government / Public Institution' }
];

export const QUALIFICATION_RATINGS = [
  { value: 'hot', label: 'Hot 🔥 (አስቸኳይ/ከፍተኛ)', color: 'text-rose-500 bg-rose-500/10' },
  { value: 'warm', label: 'Warm ☀️ (መካከለኛ ፍላጎት)', color: 'text-amber-500 bg-amber-500/10' },
  { value: 'cold', label: 'Cold ❄️ (ዝቅተኛ/ረጅም ጊዜ)', color: 'text-sky-500 bg-sky-500/10' }
];

export const leadService = {
  getLeads: async (params = {}) => (await api.get('/leads', { params })).data,
  getLeadById: async (id) => (await api.get(`/leads/${id}`)).data,
  createLead: async (data) => (await api.post('/leads', data)).data,
  updateLead: async (id, data) => (await api.put(`/leads/${id}`, data)).data,
  deleteLead: async (id) => (await api.delete(`/leads/${id}`)).data,
  convertToClient: async (id, data = {}) => (await api.post(`/leads/${id}/convert`, data)).data
};

export const clientService = {
  getClients: async (params = {}) => (await api.get('/clients', { params })).data,
  getClientById: async (id) => (await api.get(`/clients/${id}`)).data,
  createClient: async (data) => (await api.post('/clients', data)).data,
  updateClient: async (id, data) => (await api.put(`/clients/${id}`, data)).data,
  updateCreditTerms: async (id, data) => (await api.patch(`/clients/${id}/credit-terms`, data)).data
};

export const followUpService = {
  getFollowUps: async (params = {}) => (await api.get('/follow-ups', { params })).data,
  recordFollowUp: async (data) => (await api.post('/follow-ups', data)).data,
  completeFollowUp: async (id, data = {}) => (await api.patch(`/follow-ups/${id}/complete`, data)).data
};

export const siteSurveyService = {
  getSiteSurveys: async (params = {}) => (await api.get('/site-surveys', { params })).data,
  getSiteSurveyById: async (id) => (await api.get(`/site-surveys/${id}`)).data,
  scheduleSiteSurvey: async (data) => (await api.post('/site-surveys', data)).data,
  completeSiteSurvey: async (id, data) => (await api.put(`/site-surveys/${id}/complete`, data)).data,
  approveSiteSurvey: async (id, data = {}) => (await api.patch(`/site-surveys/${id}/approve`, data)).data
};

export const clientOrderService = {
  getClientOrders: async (params = {}) => (await api.get('/client-orders', { params })).data,
  getClientOrderById: async (id) => (await api.get(`/client-orders/${id}`)).data,
  createClientOrder: async (data) => (await api.post('/client-orders', data)).data,
  updateClientOrder: async (id, data) => (await api.put(`/client-orders/${id}`, data)).data,
  cancelClientOrder: async (id, reason) =>
    (await api.post(`/client-orders/${id}/cancel`, { cancellationReason: reason })).data,
  assignDesignTask: async (id, data) => (await api.post(`/client-orders/${id}/assign-design`, data)).data
};
