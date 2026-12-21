import type { Command } from "../core/command";

export type FeatureModule = {
  id: string;
  name: string;
  commands: Command[];
};
