import type { FeatureModule } from "../types";

export const settingsFeature: FeatureModule = {
  id: "settings",
  name: "Configurações",
  commands: [
    {
      id: "settings",
      title: "Configurações",
      subtitle: "Aparência",
      keywords: ["ajustes", "configurações", "settings", "aparência", "tema", "fonte", "textura", "movimento"],
      icon: "⚙",
      category: "Sistema",
      action: ({ openView }) => openView("settings")
    }
  ]
};
