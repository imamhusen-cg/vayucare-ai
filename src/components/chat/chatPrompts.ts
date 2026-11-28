import { Wind, Compass, HeartPulse, Baby, type LucideIcon } from 'lucide-react';

export interface SmartPromptChip {
  label: string;
  icon: LucideIcon;
  query: string;
}

export const SMART_PROMPT_CHIPS: SmartPromptChip[] = [
  {
    label: 'Outdoor safety for children',
    icon: Baby,
    query: 'Can my kids play outside today given current AQI?',
  },
  {
    label: 'Home ventilation hours',
    icon: Wind,
    query: 'Best time to open windows and ventilate my home today?',
  },
  {
    label: 'Commute exposure reduction',
    icon: Compass,
    query: 'How should I modify my commute today to reduce inhaled PM2.5?',
  },
  {
    label: 'Vulnerable & elder care',
    icon: HeartPulse,
    query: 'What precautions should seniors and respiratory patients take right now?',
  },
];
