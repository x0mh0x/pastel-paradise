import { FoundationExperience } from '../ui/FoundationExperience';
import { GardenExperience } from '../ui/GardenExperience';

export function App() {
  const experience = new URLSearchParams(window.location.search).get('experience');
  return experience === 'prelude' ? <FoundationExperience /> : <GardenExperience />;
}
