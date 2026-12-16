export type TestimonialStatus = 'pending' | 'approved';

export interface PublicTestimonial {
  id: string;
  name: string;
  location: string;
  rating: number;
  comment: string;
}

export interface Testimonial extends PublicTestimonial {
  status: TestimonialStatus;
  createdAt: number;
  updatedAt: number;
}
