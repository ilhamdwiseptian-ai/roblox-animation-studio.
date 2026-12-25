import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { AssetCatalogItem, AssetCategoryId } from '../types/studio';
import { ASSET_CATEGORIES, ASSET_LIBRARY } from '../lib/catalog';
import { AssetIconSvg } from './BlockyPreviews';

interface AssetLibraryViewProps {
  activeSceneTitle: string;
  onAddAssetToActiveScene: (item: AssetCatalogItem) => void;
}

export function AssetLibraryView({
  activeSceneTitle,
  onAddAssetToActiveScene,
}: AssetLibraryViewProps) {
  const [category, setCategory] = useState<AssetCategoryId | 'all'>('all');
  const [query, setQuery] = useState('');

  const filtered = ASSET_LIBRARY.filter((item) => {
    const matchCat = category === 'all' || item.category === category;
    const q = query.trim().toLowerCase();
    const matchText =
      !q ||
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q);
    return matchCat && matchText;
  });

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Asset Library 3D</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Properti Three.js prosedural siap ditambahkan ke scene aktif:{' '}
            <span className="font-medium text-slate-200">{activeSceneTitle}</span>
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari aset 3D..."
            aria-label="Cari aset 3D"
            className="h-11 w-full rounded-xl border border-white/12 bg-[#171a21] pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {ASSET_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              category === cat.id
                ? 'bg-orange-500 text-white'
                : 'border border-white/10 bg-[#171a21] text-slate-300 hover:bg-[#1f242e]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#171a21] p-10 text-center">
          <p className="text-sm font-medium text-slate-200">Tidak ada aset yang cocok</p>
          <p className="mt-1 text-xs text-slate-400">Ubah kata kunci pencarian atau pilih kategori Semua.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <div
              key={item.type}
              className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-[#171a21] p-4 transition-colors hover:border-white/20"
            >
              <AssetIconSvg type={item.type} color={item.defaultColor} />
              <div className="flex min-w-0 flex-1 flex-col">
                <h2 className="text-sm font-semibold text-white">{item.label}</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  {item.description}
                </p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] capitalize text-slate-500">
                    {item.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAddAssetToActiveScene(item)}
                    className="flex min-h-[38px] items-center gap-1 rounded-lg bg-[#252b38] px-3 text-xs font-semibold text-white transition-colors hover:bg-orange-500 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambahkan
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
