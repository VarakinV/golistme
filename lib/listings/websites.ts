export type WebsiteTemplate = {
  id: number;
  name: string;
  description: string;
  accent: string;
  preview: 'classic' | 'split' | 'dark' | 'gallery' | 'bold' | 'editorial';
};

export const WEBSITE_TEMPLATES: WebsiteTemplate[] = [
  {
    id: 1,
    name: 'Classic',
    description: 'Warm, photo-first layout with a clear hero and property facts.',
    accent: 'from-[#f4ede4] to-[#e6d6c2]',
    preview: 'classic',
  },
  {
    id: 2,
    name: 'Modern Split',
    description: 'Split hero with a bold sidebar for facts and contact details.',
    accent: 'from-[#e8eef8] to-[#ccd8ec]',
    preview: 'split',
  },
  {
    id: 3,
    name: 'Luxury Dark',
    description: 'Dark editorial styling for premium and luxury listings.',
    accent: 'from-[#1e2430] to-[#0d1118]',
    preview: 'dark',
  },
  {
    id: 4,
    name: 'Gallery Grid',
    description: 'Image-forward gallery that puts the photography first.',
    accent: 'from-[#eef2ea] to-[#d6e0d0]',
    preview: 'gallery',
  },
  {
    id: 5,
    name: 'Bold Hero',
    description: 'Full-width cinematic hero with strong headline treatment.',
    accent: 'from-[#f8e7e4] to-[#f0c9c2]',
    preview: 'bold',
  },
  {
    id: 6,
    name: 'Editorial',
    description: 'Magazine-style layout with refined typography and spacing.',
    accent: 'from-[#f2f0ec] to-[#e2ded6]',
    preview: 'editorial',
  },
];

export function getWebsiteTemplate(id: number | null | undefined) {
  return WEBSITE_TEMPLATES.find((template) => template.id === id) ?? WEBSITE_TEMPLATES[0];
}

export function isWebsiteTemplate(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    WEBSITE_TEMPLATES.some((template) => template.id === value)
  );
}
