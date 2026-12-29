// Definiciones de tipos TypeScript para EcoBooking (Alquiler Vacacional)

export type Role = 'admin' | 'host' | 'guest';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export type User = {
  id: string;
  name: string;
  email: string;
  password?: string; // Optional for security when fetching public data
  role: Role;
  phone?: string | null;
  phone_country?: string | null;
  display_name?: string | null;
  bio?: string | null;
  allow_public_whatsapp?: boolean;
  updated_at?: string | null;
  created_at: string;
};

export type Property = {
  id: string;
  host_id: string;
  title: string;
  title_en?: string | null;
  description: string;
  description_en?: string | null;
  city: string;
  country: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  category: string;
  price_per_night: number;
  weekend_price?: number | null;
  cleaning_fee?: number;
  min_price_floor?: number | null;
  max_price_ceiling?: number | null;
  min_nights_default?: number;
  timezone?: string;
  inventory_unit_id?: string | null;
  inventory_unit_name?: string | null;
  shared_versions_count?: number;
  max_guests: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  beds_config?: Record<string, number> | null;
  rating: number;
  is_published?: boolean;
  created_at: string;
};

export type CalendarDayStatus = 'available' | 'blocked' | 'hold';

export type CalendarDayOverride = {
  id?: string | number;
  property_id: string;
  calendar_date: string; // YYYY-MM-DD
  status: CalendarDayStatus;
  custom_price: number | null;
  min_stay: number | null;
  note?: string | null;
};

export type PricingRuleType =
  | 'SEASONAL'
  | 'WEEKEND'
  | 'LONG_STAY'
  | 'LAST_MINUTE'
  | 'EARLY_BIRD';

export type PricingAdjustmentType = 'PERCENTAGE' | 'FIXED_AMOUNT' | 'OVERRIDE';

export type PricingRuleConditions = {
  minNights?: number;
  daysBeforeCheckIn?: number;
  minDaysBeforeCheckIn?: number;
  daysOfWeek?: number[]; // 0=Dom ... 6=Sab
};

export type PricingRule = {
  id: string;
  property_id: string;
  rule_type: PricingRuleType;
  name: string;
  start_date?: string | null; // YYYY-MM-DD
  end_date?: string | null;   // YYYY-MM-DD
  adjustment_type: PricingAdjustmentType;
  adjustment_value: number;
  conditions: PricingRuleConditions;
  priority: number;
  is_active: boolean;
};

export type ExternalCalendarPlatform =
  | 'airbnb'
  | 'booking'
  | 'vrbo'
  | 'expedia'
  | 'google'
  | 'other';

export type ExternalCalendar = {
  id: string;
  inventory_unit_id: string;
  platform: ExternalCalendarPlatform;
  name: string;
  ical_url: string;
  last_synced_at: string | null;
  last_sync_status: 'pending' | 'ok' | 'error';
  last_sync_error: string | null;
  events_count: number;
};

export type SiblingPropertySummary = {
  id: string;
  title: string;
  price_per_night: number;
  category: string;
};

export type BookedDateRange = {
  start_date: string; // YYYY-MM-DD
  end_date: string;   // YYYY-MM-DD
  source?: 'ecobooking' | ExternalCalendarPlatform;
  label?: string;
};

export type NightlyPriceTier = 'eco_savings' | 'standard' | 'high_demand';

export type NightlyRateBreakdown = {
  date: string; // YYYY-MM-DD
  basePrice: number;
  preDiscountPrice: number;
  finalPrice: number;
  minStay: number;
  tier: NightlyPriceTier;
  appliedRuleLabel: string;
  isAvailable: boolean;
  unavailableReason?: 'booked' | 'blocked' | 'hold' | 'past';
};

export type PriceQuote = {
  nights: number;
  nightlyBreakdown: NightlyRateBreakdown[];
  baseSubtotal: number;
  subtotal: number;
  discountTotal: number;
  discountLabels: string[];
  cleaningFee: number;
  platformFeeRate: number;
  platformFee: number;
  hostPayout: number;
  ecoFee: number;
  ecoFeeRate: number;
  totalPrice: number;
  averageNightlyPrice: number;
  requiredMinStay: number;
  isAvailable: boolean;
  unavailableDates: string[];
  validationError?: string;
};

export type Image = {
  id: string;
  property_id: string;
  url: string;
  is_primary: boolean;
  display_order?: number;
  created_at: string;
};

export type Booking = {
  id: string;
  property_id: string;
  guest_id: string;
  start_date: string;
  end_date: string;
  total_price: number;
  status: BookingStatus;
  created_at: string;
};

export type Review = {
  id: string;
  property_id: string;
  guest_id: string;
  rating: number;
  comment: string;
  created_at: string;
};

// Tipos formateados para la UI (Consultas JOIN)

export type PropertyWithPrimaryImage = Property & {
  image_url?: string;
  host_name?: string;
};

export type PropertyDetail = Property & {
  host_name: string;
  host_email: string;
  host_bio?: string | null;
  host_public_whatsapp?: string | null;
  images: Image[];
};

export type FormattedBooking = Booking & {
  property_title: string;
  property_city: string;
  guest_name: string;
  guest_email: string;
  guest_phone?: string | null;
  host_name?: string;
  host_phone?: string | null;
  property_image?: string;
};

export type ReviewWithGuest = Review & {
  guest_name: string;
};

export type Revenue = {
  month: string;
  revenue: number;
};

export type CustomersTableType = {
  id: string;
  name: string;
  email: string;
  image_url: string;
  total_invoices: number;
  total_pending: string;
  total_paid: string;
};

export type FormattedCustomersTable = CustomersTableType;

export type PropertyFilters = {
  query?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  guests?: number;
  bedrooms?: number;
  bathrooms?: number;
  amenities?: string[];
  startDate?: string;
  endDate?: string;
};

export type MessageType = 'text' | 'system';

export type ConversationSummary = {
  id: string;
  property_id: string;
  property_title: string;
  property_city: string;
  property_price: number;
  property_image: string | null;
  guest_id: string;
  guest_name: string;
  host_id: string;
  host_name: string;
  booking_id: string | null;
  booking_status: BookingStatus | null;
  booking_start_date: string | null;
  booking_end_date: string | null;
  booking_total_price: number | null;
  has_confirmed_booking: boolean;
  last_message_preview: string | null;
  last_message_at: string;
  unread_count: number;
  counterparty_last_read_at: string | null;
  viewer_role: 'guest' | 'host';
};

export type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  sender_name: string | null;
  message_type: MessageType;
  body: string;
  was_redacted: boolean;
  created_at: string;
};




