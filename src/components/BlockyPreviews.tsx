import { AssetTypeId, CharacterProfile } from '../types/studio';

export function CharacterAvatarSvg({
  character,
  size = 88,
}: {
  character: CharacterProfile;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-label={`Avatar ${character.name}`}
      className="shrink-0"
    >
      {/* Subtle studio backdrop */}
      <rect x="0" y="0" width="100" height="100" rx="16" fill="#1e2430" />
      <ellipse cx="50" cy="88" rx="26" ry="6" fill="rgba(0,0,0,0.35)" />

      {/* Cape accessory behind torso */}
      {character.accessory === 'cape' && (
        <path d="M30 46 L70 46 L76 82 L24 82 Z" fill="#b91c1c" />
      )}

      {/* Backpack strap preview */}
      {character.accessory === 'backpack' && (
        <rect x="26" y="45" width="48" height="24" rx="4" fill="#334155" />
      )}

      {/* Legs */}
      <rect x="35" y="66" width="14" height="22" rx="2" fill={character.pantsColor} />
      <rect x="51" y="66" width="14" height="22" rx="2" fill={character.pantsColor} />

      {/* Arms */}
      <rect x="21" y="44" width="12" height="23" rx="2" fill={character.shirtColor} />
      <rect x="21" y="62" width="12" height="6" rx="1.5" fill={character.skinColor} />
      <rect x="67" y="44" width="12" height="23" rx="2" fill={character.shirtColor} />
      <rect x="67" y="62" width="12" height="6" rx="1.5" fill={character.skinColor} />

      {/* Sword accessory */}
      {character.accessory === 'sword' && (
        <g transform="translate(74, 42) rotate(18)">
          <rect x="-2" y="-14" width="4" height="24" fill="#e2e8f0" rx="1" />
          <rect x="-7" y="8" width="14" height="4" fill="#facc15" rx="1" />
          <rect x="-2" y="12" width="4" height="7" fill="#78350f" rx="1" />
        </g>
      )}

      {/* Torso */}
      <rect x="34" y="44" width="32" height="23" rx="2" fill={character.shirtColor} />
      <rect x="34" y="63" width="32" height="4" fill="#0f172a" />

      {/* Head */}
      <rect x="37" y="18" width="26" height="24" rx="4" fill={character.skinColor} />

      {/* Facial expression */}
      {character.defaultExpression === 'cool' ? (
        <g>
          <rect x="40" y="25" width="9" height="6" rx="1.5" fill="#0f172a" />
          <rect x="51" y="25" width="9" height="6" rx="1.5" fill="#0f172a" />
          <line x1="49" y1="27" x2="51" y2="27" stroke="#0f172a" strokeWidth="2" />
        </g>
      ) : (
        <g>
          <circle cx="44" cy="28" r="2.2" fill="#0f172a" />
          <circle cx="56" cy="28" r="2.2" fill="#0f172a" />
        </g>
      )}

      {character.accessory === 'glasses' && character.defaultExpression !== 'cool' && (
        <g fill="none" stroke="#0f172a" strokeWidth="1.8">
          <rect x="39.5" y="24" width="9" height="7" rx="1.5" />
          <rect x="51.5" y="24" width="9" height="7" rx="1.5" />
          <line x1="48.5" y1="27" x2="51.5" y2="27" />
        </g>
      )}

      {character.defaultExpression === 'surprised' ? (
        <circle cx="50" cy="36" r="2.8" fill="#0f172a" />
      ) : character.defaultExpression === 'angry' ? (
        <path d="M44 37 Q50 33 56 37" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
      ) : character.defaultExpression === 'sad' ? (
        <path d="M44 37.5 Q50 34 56 37.5" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
      ) : (
        <path d="M44 35 Q50 40 56 35" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
      )}

      {/* Hat styles */}
      {character.hatStyle === 'spiky' && (
        <g fill={character.hatColor}>
          <rect x="35" y="14" width="30" height="8" rx="2" />
          <polygon points="36,16 42,7 48,16" />
          <polygon points="44,15 50,5 56,15" />
          <polygon points="52,16 58,7 64,16" />
        </g>
      )}
      {character.hatStyle === 'cap' && (
        <g fill={character.hatColor}>
          <rect x="35" y="12" width="30" height="10" rx="3" />
          <rect x="37" y="19" width="34" height="4" rx="2" />
        </g>
      )}
      {character.hatStyle === 'crown' && (
        <g fill={character.hatColor}>
          <polygon points="37,20 39,9 46,15 50,7 54,15 61,9 63,20" />
          <rect x="37" y="17" width="26" height="4" rx="1" />
        </g>
      )}
      {character.hatStyle === 'beanie' && (
        <g>
          <rect x="35" y="11" width="30" height="12" rx="5" fill={character.hatColor} />
          <rect x="34" y="18" width="32" height="5" rx="2" fill="#e2e8f0" />
          <circle cx="50" cy="9" r="3.5" fill={character.hatColor} />
        </g>
      )}
      {character.hatStyle === 'headphones' && (
        <g>
          <path d="M36 27 Q36 11 50 11 Q64 11 64 27" fill="none" stroke={character.hatColor} strokeWidth="4" />
          <rect x="31" y="23" width="6" height="12" rx="2" fill="#f97316" />
          <rect x="63" y="23" width="6" height="12" rx="2" fill="#f97316" />
        </g>
      )}
      {character.hatStyle === 'helmet' && (
        <g>
          <rect x="34" y="12" width="32" height="16" rx="6" fill={character.hatColor} />
          <rect x="39" y="19" width="22" height="7" rx="2" fill="#38bdf8" opacity="0.8" />
        </g>
      )}
    </svg>
  );
}

export function AssetIconSvg({
  type,
  color,
}: {
  type: AssetTypeId;
  color: string;
}) {
  return (
    <svg width="48" height="48" viewBox="0 0 64 64" className="shrink-0" aria-hidden="true">
      <rect x="0" y="0" width="64" height="64" rx="12" fill="#1e2430" />
      {type === 'tree' && (
        <>
          <rect x="27" y="34" width="10" height="20" fill="#6c4f3d" />
          <rect x="14" y="18" width="36" height="18" rx="2" fill={color} />
          <rect x="20" y="10" width="24" height="12" rx="2" fill={color} />
        </>
      )}
      {type === 'pine_tree' && (
        <>
          <rect x="28" y="42" width="8" height="12" fill="#6c4f3d" />
          <polygon points="32,8 16,32 48,32" fill={color} />
          <polygon points="32,20 12,44 52,44" fill={color} />
        </>
      )}
      {type === 'rock' && (
        <>
          <polygon points="14,48 22,26 42,24 52,48" fill={color} />
          <polygon points="32,48 40,32 54,36 56,48" fill="#475569" />
        </>
      )}
      {type === 'bush' && (
        <>
          <rect x="12" y="32" width="40" height="18" rx="4" fill={color} />
          <rect x="20" y="24" width="24" height="14" rx="4" fill={color} />
        </>
      )}
      {type === 'house' && (
        <>
          <rect x="16" y="28" width="32" height="24" fill="#f1f5f9" />
          <polygon points="10,30 32,12 54,30" fill={color} />
          <rect x="27" y="38" width="10" height="14" fill="#6c4f3d" />
        </>
      )}
      {type === 'tower_block' && (
        <>
          <rect x="19" y="12" width="26" height="42" fill={color} />
          <rect x="24" y="18" width="6" height="6" fill="#fef08a" />
          <rect x="34" y="18" width="6" height="6" fill="#fef08a" />
          <rect x="24" y="29" width="6" height="6" fill="#1e293b" />
          <rect x="34" y="29" width="6" height="6" fill="#fef08a" />
          <rect x="24" y="40" width="6" height="6" fill="#fef08a" />
          <rect x="34" y="40" width="6" height="6" fill="#1e293b" />
        </>
      )}
      {type === 'car' && (
        <>
          <rect x="12" y="30" width="40" height="14" rx="3" fill={color} />
          <rect x="19" y="20" width="24" height="12" rx="3" fill="#bae6fd" />
          <circle cx="20" cy="46" r="6" fill="#0f172a" />
          <circle cx="44" cy="46" r="6" fill="#0f172a" />
        </>
      )}
      {type === 'skateboard' && (
        <>
          <rect x="10" y="32" width="44" height="7" rx="3.5" fill={color} />
          <circle cx="19" cy="43" r="4" fill="#0f172a" />
          <circle cx="45" cy="43" r="4" fill="#0f172a" />
        </>
      )}
      {type === 'chest' && (
        <>
          <rect x="14" y="24" width="36" height="24" rx="2" fill={color} />
          <rect x="14" y="32" width="36" height="4" fill="#facc15" />
          <rect x="28" y="29" width="8" height="10" rx="1" fill="#facc15" />
        </>
      )}
      {type === 'trophy' && (
        <>
          <rect x="22" y="46" width="20" height="8" fill="#1e293b" />
          <rect x="29" y="34" width="6" height="12" fill={color} />
          <path d="M18 14 H46 L42 32 Q32 38 22 32 Z" fill={color} />
        </>
      )}
      {type === 'table' && (
        <>
          <rect x="12" y="24" width="40" height="6" fill={color} />
          <rect x="16" y="30" width="5" height="20" fill="#334155" />
          <rect x="43" y="30" width="5" height="20" fill="#334155" />
        </>
      )}
      {type === 'street_lamp' && (
        <>
          <rect x="28" y="16" width="4" height="36" fill="#475569" />
          <rect x="28" y="14" width="16" height="4" fill="#475569" />
          <rect x="38" y="18" width="10" height="10" rx="2" fill={color} />
        </>
      )}
      {type === 'fence' && (
        <>
          <rect x="14" y="20" width="6" height="30" fill={color} />
          <rect x="29" y="20" width="6" height="30" fill={color} />
          <rect x="44" y="20" width="6" height="30" fill={color} />
          <rect x="12" y="28" width="40" height="5" fill={color} />
          <rect x="12" y="40" width="40" height="5" fill={color} />
        </>
      )}
      {type === 'flag' && (
        <>
          <rect x="18" y="12" width="4" height="40" fill="#cbd5e1" />
          <rect x="22" y="14" width="24" height="16" rx="2" fill={color} />
        </>
      )}
      {type === 'portal' && (
        <>
          <circle cx="32" cy="32" r="19" fill="none" stroke="#475569" strokeWidth="6" />
          <circle cx="32" cy="32" r="14" fill={color} opacity="0.85" />
        </>
      )}
      {type === 'campfire' && (
        <>
          <rect x="16" y="42" width="32" height="6" rx="2" fill="#6c4f3d" transform="rotate(-12 32 45)" />
          <rect x="16" y="42" width="32" height="6" rx="2" fill="#7c563f" transform="rotate(12 32 45)" />
          <polygon points="32,12 20,42 44,42" fill={color} />
          <polygon points="32,24 26,42 38,42" fill="#fef08a" />
        </>
      )}
      {type === 'star_orb' && (
        <polygon points="32,10 39,25 55,27 43,38 46,54 32,46 18,54 21,38 9,27 25,25" fill={color} />
      )}
    </svg>
  );
}
