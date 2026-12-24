import { Lock } from "lucide-react";
import { COSMETICS_CATALOG, type CosmeticRarity } from "@block-shooter/shared";
import HubLayout from "../layout/HubLayout";
import AccountGate from "../components/AccountGate";

const rarityClass: Record<CosmeticRarity, string> = {
  common: "border-white/20 text-gray-300",
  rare: "border-blue-500/60 text-blue-300",
  epic: "border-yellow-500/60 text-yellow-300",
};

const ShopPage = () => {
  return (
    <HubLayout>
      <AccountGate feature="Shop">
        <div className="flex flex-col gap-6 font-mono">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-widest">
              Cosmetics Shop
            </h1>
            <p className="text-xs text-gray-400 mt-1">
              Preview weapon skins, visor colorways, and calling cards unlocked through XP.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {COSMETICS_CATALOG.map((item) => {
              const starter = item.unlockLevel <= 1;
              return (
                <div
                  key={item.id}
                  className="bg-black/40 border-4 border-white/15 p-5 flex flex-col gap-3"
                >
                  <div
                    className="w-full h-20 border-2 border-white/15"
                    style={{ backgroundColor: item.colorHex }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black uppercase tracking-widest text-white">
                      {item.name}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-widest border ${rarityClass[item.rarity]}`}
                    >
                      {item.rarity}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-gray-400">
                    <span>{item.category.replace("_", " ")}</span>
                    <span className="flex items-center gap-1 tabular-nums">
                      {starter ? (
                        "Unlocked"
                      ) : (
                        <>
                          <Lock className="w-3 h-3" />
                          Lvl {item.unlockLevel}
                        </>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </AccountGate>
    </HubLayout>
  );
};

export default ShopPage;
