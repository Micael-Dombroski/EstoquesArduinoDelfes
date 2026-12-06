import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Estoque Delfes — Controle & Reposição Inteligente",
    short_name: "Estoque Delfes",
    description:
      "Aplicativo de controle de estoque, separação de materiais, ordens de compra e reposição inteligente.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#0F172A",
    theme_color: "#1D4ED8",
    categories: ["business", "productivity", "utilities"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/pwa-icon/192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-icon/512",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-icon/maskable",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Retirar Material",
        short_name: "Retirada",
        description: "Solicitar ou dar baixa em retirada de materiais",
        url: "/saida",
        icons: [{ src: "/pwa-icon/192", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Reposição de Estoque",
        short_name: "Reposição",
        description: "Sugestões de estoque baixo e solicitação de itens",
        url: "/",
        icons: [{ src: "/pwa-icon/192", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Pedidos e Ordens de Compra",
        short_name: "Pedidos / OC",
        description: "Acompanhar solicitações e Ordens de Compra",
        url: "/pedidos",
        icons: [{ src: "/pwa-icon/192", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Catálogo de Produtos",
        short_name: "Produtos",
        description: "Consultar saldo, estoque mínimo e situação",
        url: "/produtos",
        icons: [{ src: "/pwa-icon/192", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
