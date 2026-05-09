import React, { useState } from "react";
import { Template } from "../types";

interface Props {
  templates: Template[];
  selectedId: string | null;
  onSelect: (template: Template) => void;
  onApply: (template: Template, customText: string) => void;
  applying: boolean;
}

const CATEGORIES = ["All", "Real Estate", "Social Media", "Business", "Food & Beverage", "Trust & Social Proof", "E-commerce", "Events", "Agency / Portfolio"];

export default function TemplateGallery({ templates, selectedId, onSelect, onApply, applying }: Props) {
  const [category, setCategory] = useState("All");
  const [customText, setCustomText] = useState("");
  const [search, setSearch] = useState("");

  const filtered = templates.filter((t) => {
    const matchCat = category === "All" || t.category === category;
    const matchSearch = !search || t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.tags.some((tag) => tag.includes(search.toLowerCase()));
    return matchCat && matchSearch;
  });

  const selected = templates.find((t) => t.id === selectedId);

  return (
    <div className="flex gap-4 h-full">
      {/* Template Grid */}
      <div className="flex-1 overflow-y-auto">
        {/* Search */}
        <div className="flex gap-3 mb-4">
          <input
            type="text"
            placeholder="Search templates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-400 focus:outline-none focus:border-violet-500"
          />
        </div>

        {/* Category Tabs */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap font-medium transition-colors ${
                category === cat
                  ? "bg-violet-600 text-white"
                  : "bg-gray-700 text-gray-300 hover:bg-gray-600"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-2 gap-3">
          {filtered.map((tmpl) => (
            <div
              key={tmpl.id}
              onClick={() => onSelect(tmpl)}
              className={`
                rounded-xl border-2 p-4 cursor-pointer transition-all duration-150
                ${selectedId === tmpl.id
                  ? "border-violet-500 bg-violet-500/10"
                  : "border-gray-700 bg-gray-800 hover:border-gray-500 hover:bg-gray-750"}
              `}
            >
              <div className="text-3xl mb-2">{tmpl.thumbnail}</div>
              <div className="font-semibold text-white text-sm mb-1">{tmpl.name}</div>
              <div className="text-xs text-violet-400 mb-2">{tmpl.category}</div>
              <div className="text-xs text-gray-400 mb-3 line-clamp-2">{tmpl.description}</div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">⏱ {tmpl.duration_hint}</span>
                {selectedId === tmpl.id && (
                  <span className="text-xs text-violet-400 font-medium">✓ Selected</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1 mt-2">
                {tmpl.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="text-[10px] bg-gray-700 text-gray-400 px-2 py-0.5 rounded-full">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Apply Panel */}
      {selected && (
        <div className="w-64 bg-gray-800 rounded-xl p-4 flex-shrink-0 h-fit sticky top-0">
          <div className="text-4xl mb-3 text-center">{selected.thumbnail}</div>
          <h3 className="text-white font-bold mb-1">{selected.name}</h3>
          <p className="text-gray-400 text-xs mb-4">{selected.description}</p>

          <div className="mb-4">
            <label className="text-xs text-gray-400 block mb-1">Custom text / brand name</label>
            <input
              type="text"
              placeholder="e.g. John's Realty | (555) 123-4567"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-400 focus:outline-none focus:border-violet-500"
            />
          </div>

          <div className="mb-4">
            <div className="text-xs text-gray-400 mb-2">Operations included:</div>
            {selected.operations.map((op, i) => (
              <div key={i} className="flex items-center gap-2 text-xs text-gray-300 mb-1">
                <span className="text-violet-400">✓</span>
                <span className="capitalize">{op.type.replace(/_/g, " ")}</span>
              </div>
            ))}
          </div>

          <button
            onClick={() => onApply(selected, customText)}
            disabled={applying}
            className="w-full bg-violet-600 hover:bg-violet-500 disabled:bg-gray-600 text-white font-semibold py-2.5 rounded-lg transition-colors text-sm"
          >
            {applying ? "⚙️ Applying..." : "⚡ Apply Template"}
          </button>
        </div>
      )}
    </div>
  );
}
