type WeaponIconProps = {
  category?: string;
  weaponId?: string;
  className?: string;
};

const resolveCategory = (category?: string, weaponId?: string): string => {
  if (category) return category;
  if (weaponId === "burstRifle") return "Burst Rifle";
  if (weaponId === "pistol") return "Pistol";
  return "Assault Rifle";
};

// flat three tone marathon style svg weapon icons inside a rectangular border
const WeaponIcon = ({
  category,
  weaponId,
  className = "w-16 h-8",
}: WeaponIconProps) => {
  const cat = resolveCategory(category, weaponId);

  return (
    <svg
      viewBox="0 0 64 28"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="62"
        height="26"
        fill="#141418"
        stroke="#f5f5f5"
        strokeWidth="1.5"
      />
      <rect x="1" y="1" width="4" height="26" fill="#d4ff00" />

      {cat === "Pistol" && (
        <g>
          <rect x="18" y="8" width="24" height="6" fill="#f5f5f5" />
          <rect x="20" y="14" width="6" height="9" fill="#f5f5f5" />
          <rect x="34" y="10" width="6" height="2" fill="#d4ff00" />
        </g>
      )}

      {cat === "SMG" && (
        <g>
          <rect x="14" y="10" width="28" height="6" fill="#f5f5f5" />
          <rect x="24" y="16" width="5" height="8" fill="#d4ff00" />
          <rect x="18" y="16" width="4" height="6" fill="#f5f5f5" />
          <rect x="42" y="12" width="8" height="2" fill="#f5f5f5" />
        </g>
      )}

      {cat === "Assault Rifle" && (
        <g>
          <rect x="10" y="10" width="38" height="6" fill="#f5f5f5" />
          <rect x="28" y="16" width="5" height="8" fill="#d4ff00" />
          <rect x="18" y="16" width="4" height="6" fill="#f5f5f5" />
          <rect x="48" y="12" width="8" height="2" fill="#f5f5f5" />
        </g>
      )}

      {cat === "Burst Rifle" && (
        <g>
          <rect x="10" y="9" width="36" height="7" fill="#f5f5f5" />
          <rect x="24" y="7" width="10" height="2" fill="#d4ff00" />
          <rect x="26" y="16" width="5" height="7" fill="#f5f5f5" />
          <rect x="46" y="11" width="10" height="3" fill="#d4ff00" />
        </g>
      )}

      {cat === "Shotgun" && (
        <g>
          <rect x="10" y="10" width="42" height="5" fill="#f5f5f5" />
          <rect x="22" y="15" width="14" height="3" fill="#d4ff00" />
          <rect x="12" y="15" width="8" height="6" fill="#f5f5f5" />
        </g>
      )}

      {cat === "Sniper" && (
        <g>
          <rect x="8" y="12" width="48" height="4" fill="#f5f5f5" />
          <rect x="20" y="7" width="14" height="3" fill="#d4ff00" />
          <rect x="26" y="16" width="5" height="6" fill="#f5f5f5" />
          <rect x="48" y="11" width="8" height="2" fill="#d4ff00" />
        </g>
      )}

      {cat === "Fusion Rifle" && (
        <g>
          <rect x="12" y="9" width="34" height="9" fill="#f5f5f5" />
          <rect x="30" y="11" width="12" height="5" fill="#d4ff00" />
          <rect x="46" y="12" width="10" height="3" fill="#d4ff00" />
        </g>
      )}

      {cat === "Railgun" && (
        <g>
          <rect x="10" y="9" width="44" height="3" fill="#f5f5f5" />
          <rect x="10" y="15" width="44" height="3" fill="#f5f5f5" />
          <rect x="18" y="12" width="32" height="3" fill="#d4ff00" />
        </g>
      )}

      {cat === "Flamethrower" && (
        <g>
          <rect x="12" y="10" width="32" height="7" fill="#f5f5f5" />
          <rect x="18" y="17" width="12" height="5" fill="#d4ff00" />
          <rect x="44" y="12" width="10" height="3" fill="#d4ff00" />
        </g>
      )}
    </svg>
  );
};

export default WeaponIcon;
