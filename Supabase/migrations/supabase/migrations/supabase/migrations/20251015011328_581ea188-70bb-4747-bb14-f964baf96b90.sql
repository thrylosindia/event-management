-- Create FAQs table
CREATE TABLE public.faqs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

-- Anyone can view FAQs
CREATE POLICY "Anyone can view FAQs"
ON public.faqs
FOR SELECT
USING (true);

-- Admins can insert FAQs
CREATE POLICY "Admins can insert FAQs"
ON public.faqs
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'));

-- Admins can update FAQs
CREATE POLICY "Admins can update FAQs"
ON public.faqs
FOR UPDATE
USING (has_role(auth.uid(), 'admin'));

-- Admins can delete FAQs
CREATE POLICY "Admins can delete FAQs"
ON public.faqs
FOR DELETE
USING (has_role(auth.uid(), 'admin'));

-- Add trigger for updated_at
CREATE TRIGGER update_faqs_updated_at
BEFORE UPDATE ON public.faqs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default FAQs
INSERT INTO public.faqs (question, answer, display_order) VALUES
('Who can participate in Aarambhathon?', 'Aarambhathon is exclusively for first-year undergraduate students of K.R. Mangalam University. No prior coding experience is required!', 1),
('Do I need a team to participate?', 'You can participate duo or in a team of up to 4 members. We''ll also help you find teammates if needed!', 2),
('Is there any registration fee?', 'No! Aarambhathon is completely free to participate. We want to make innovation accessible to everyone.', 3),
('What should I bring?', 'Bring your laptop, charger, enthusiasm, and creativity! We''ll provide Workspace, WiFi, and an amazing environment.', 4),
('Will there be mentors available?', 'Yes! Industry professionals and senior students will be available throughout the event to guide and mentor you.', 5),
('What if I don''t know how to code?', 'That''s perfectly fine! You can contribute through design, ideation, presentation, or learn to code during the event. Everyone is welcome!', 6);