import { AnimationLabExperience } from '../ui/AnimationLabExperience';
import { FoundationExperience } from '../ui/FoundationExperience';
import { GardenExperience } from '../ui/GardenExperience';
import { ProtagonistExperience } from '../ui/ProtagonistExperience';

export function App() {
  const experience = new URLSearchParams(window.location.search).get('experience');
  if (experience === 'prelude') return <FoundationExperience />;
  if (experience === 'garden') return <GardenExperience />;
  if (experience === 'protagonist') return <ProtagonistExperience />;
  return <AnimationLabExperience />;
}
