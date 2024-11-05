import { Tone } from '~common/enums';

export const toneDescription: Record<Tone, string> = {
  formal:
    'Structured and professional, with precise language, used in academic papers, legal documents, and official communications.',
  informal:
    'Friendly and relaxed, often with contractions, colloquialisms, or slang, ideal for personal emails, blogs, and casual messages.',
  casual:
    'A bit more laid-back than informal, but still appropriate for a wide audience, used in lifestyle blogs, social media, and general articles.',
  persuasive: "Focused on influencing the reader's opinion, commonly used in marketing, speeches, or opinion pieces.",
  objective:
    'Neutral and unbiased, presenting facts without emotion or personal opinion, typical in news reporting and scientific writing.',
  conversational:
    'Chatty and engaging, as though speaking directly to the reader; great for blogs, emails, and customer-focused writing.',
  humorous:
    'Playful and entertaining, often with puns or jokes, seen in lighthearted blogs, ads, and social media content.',
  serious:
    'Straightforward and earnest, used for topics requiring respect or sensitivity, like official statements or news on serious events.'
};
