type E = readonly [string, string, string];
export const dictPanels = {
  "Export data": ["Exporter les données", "Exportar los datos", "Esporta i dati"],
  "Connect through MCP": ["Connexion via MCP", "Conectar mediante MCP", "Collegamento tramite MCP"],
  "Saved ({n})": ["Enregistrés ({n})", "Guardados ({n})", "Salvati ({n})"],
  "Saved papers": ["Articles enregistrés", "Artículos guardados", "Articoli salvati"],
  "No saved papers yet. Use Save on the evidence sample or on a search result to keep a paper here.": ["Aucun article enregistré pour l’instant. Utilisez « Enregistrer » sur l’extrait de preuve ou sur un résultat de recherche pour garder un article ici.", "Todavía no hay artículos guardados. Usa «Guardar» en el ejemplo de evidencia o en un resultado de búsqueda para conservar un artículo aquí.", "Nessun articolo salvato per ora. Usa «Salva» sull’esempio di prova o su un risultato di ricerca per tenere qui un articolo."],
  "Remove {title} from saved": ["Retirer {title} des articles enregistrés", "Quitar {title} de los guardados", "Rimuovi {title} dai salvati"],
} as const satisfies Record<string, E>;
