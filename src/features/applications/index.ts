import type { FeatureModule } from "../types";

export const applicationsFeature: FeatureModule = {
  id: "applications",
  name: "Aplicativos",
  commands: [
    {
      id: "applications",
      title: "Abrir aplicativo",
      subtitle: "Pesquisar programas instalados no Windows",
      keywords: ["apps", "aplicativos", "programa", "abrir", "windows"],
      icon: "▹",
      category: "Sistema",
      action: ({ openView }) => openView("applications")
    }
  ]
};
