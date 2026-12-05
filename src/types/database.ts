export interface Category {
  id: string;
  name: string;
  createdAt?: string;
}

export interface SocialLinks {
  facebook?: string;
  instagram?: string;
  linkedin?: string;
  youtube?: string;
}

export interface Practitioner {
  id: string;
  user_id?: string;
  email?: string;
  name: string;
  specialty: string;
  bio: string;
  rating: number;
  reviewsCount: number;
  image: string;
  createdAt?: string;
  video_url?: string;
  certifications?: string[];
  expertise?: string[];
  social_links?: SocialLinks;
  approval_status?: "pending_approval" | "published" | "rejected";
}


export interface Expertise {
  id: string;
  name: string;
  createdAt?: string;
}

export interface Service {
  id: string;
  name: string;
  price: number;
  duration: string;
  rating: number;
  practitioner: string;
  category: string; // Kept for backward compatibility
  categories?: string[]; // Array of category names
  categoryIds?: string[]; // Array of category IDs
  image: string;
  description: string;
  createdAt?: string;
  video_url?: string;
  benefits?: string[];
  process?: string[];
  approval_status?: "pending_approval" | "published" | "rejected";
}

export interface Keyword {
  id: string;
  word: string;
  categories?: string[];
  categoryIds?: string[];
  chakras?: string[];
  createdAt?: string;
  customCss?: string;
  publishDate?: string;
}

export interface Booking {
  id: string;
  serviceId: string;
  serviceName: string;
  practitionerId: string;
  practitionerName: string;
  date: string;
  timeSlot: string;
  price: number;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  notes: string;
  status: "pending" | "confirmed" | "cancelled";
  paymentStatus: "unpaid" | "paid";
  createdAt?: string;
}

export interface Review {
  id: string;
  serviceId: string;
  serviceName: string;
  practitionerId: string;
  practitionerName: string;
  clientName: string;
  rating: number;
  comment: string;
  date: string;
  createdAt?: string;
}

export interface Blog {
  id: string;
  slug?: string;
  title: string;
  category: string;
  author: string;
  content: string;
  date: string;
  readTime: string;
  image: string;
  images?: string[];
  videos?: string[];
  section?: string | null;
  is_show_featured_page?: boolean;
  views?: number;
  createdAt?: string;
  approval_status?: "pending_approval" | "published" | "rejected";
  content_type?: ContentType;
  content_format?: ContentFormat;
  meta_title?: string;
  meta_description?: string;
  focus_keyword?: string;
  canonical_url?: string;
  robots_directive?: string;
  author_bio?: string;
  reviewed_by?: string;
  updated_at?: string;
  schema_type?: "Article" | "BlogPosting" | "FAQPage" | "HowTo";
  faq_pairs?: { question: string; answer: string }[];
  tldr?: string;
  /** Short factual bullet points shown under the quick answer (up to 10). */
  key_takeaways?: string[];
  /** Cited references shown as "Sources and further reading" (up to 10). */
  sources?: { title: string; url: string }[];
  /** Downloads and links shown as "Supporting resources" under the article (up to 10). */
  resources?: { title: string; url: string; description: string }[];
  /** Wikipedia / Wikidata pages for the main subject (entity links for AI systems). */
  same_as?: string[];
  /** Other phrases people search for. */
  secondary_keywords?: string[];
  /** When the named expert last checked the article (YYYY-MM-DD). */
  last_reviewed?: string | null;
  featured_image_alt?: string;
  og_image_override?: string;
  video_embed_url?: string;
  video_transcript?: string;
  tags?: string[];
  pillar_cluster?: string;
  pinned_related_articles?: string[];
  status?: "draft" | "scheduled" | "published";
}

export type ContentType =
  | "normal"
  | "faq"
  | "comparison"
  | "case_study"
  | "glossary"
  | "video"
  | "qa_style";

export type ContentFormat = "plain_text" | "html" | "markdown";

export type GlossaryIllustration = string | null;

export interface GlossaryTerm {
  id: string;
  word: string;
  phonetic: string;
  category: string;
  definition: string;
  illustration?: GlossaryIllustration;
  createdAt?: string;
  slug?: string;
  status?: "draft" | "published";
}

export interface GlossaryCategory {
  id: string;
  name: string;
  createdAt?: string;
}

export interface BlogCategory {
  id: string;
  name: string;
  createdAt?: string;
  approval_status?: "pending_approval" | "published" | "rejected";
}


export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  verified: boolean;
  isPublished: boolean;
  createdAt?: string;
  /** Page address of the question's own page, /blog/faq/<slug> (see lib/faqShared.ts for the full entry). */
  slug?: string;
  shortAnswer?: string;
  /** Named reviewer; shown in the verified badge when set. */
  reviewedBy?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  image: string;
  bio?: string;
  order_index?: number;
  createdAt?: string;
}

