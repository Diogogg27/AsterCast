import type { FeatureModule } from "../types";

export const snippetsFeature: FeatureModule = {
  id: "snippets",
  name: "Snippets",
  commands: [
    {
      id: "snippets",
      title: "Snippets",
      subtitle: "Textos rápidos e templates pessoais",
      keywords: ["snippet", "template", "texto"],
      icon: "⌘",
      category: "Produtividade",
      action: ({ openView }) => openView("snippets")
    }
  ]
};
