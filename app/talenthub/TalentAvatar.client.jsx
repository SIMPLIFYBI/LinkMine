"use client";

import Image from "next/image";
import { useState } from "react";
import { UserRound } from "lucide-react";
import { getTalentAnimal, getTalentAvatarBackground } from "@/lib/talentAvatarConfig";

const sizes = {
  sm: "h-[3.125rem] w-[3.125rem]",
  md: "h-[4.375rem] w-[4.375rem]",
  lg: "h-[6.25rem] w-[6.25rem]",
};

export default function TalentAvatar({ animal, descriptor, alias, background, size = "md", className = "" }) {
  const animalConfig = getTalentAnimal(animal);
  const [failed, setFailed] = useState("");
  const pixels = { sm: 50, md: 70, lg: 100 }[size] || 70;

  const descriptorClass = descriptor ? `talent-avatar-${String(descriptor).toLowerCase()}` : "";
  const backgroundColor = getTalentAvatarBackground(background, alias);

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full border border-white/20 ${sizes[size] || sizes.md} ${descriptorClass} ${className}`}
      style={{ backgroundColor }}
    >
      {animalConfig && failed !== animalConfig.id ? (
        <Image
          width={pixels}
          height={pixels}
          key={animalConfig.id}
          src={animalConfig.assetPath}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(animalConfig.id)}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-cyan-100" aria-hidden="true">
          <UserRound className="h-1/2 w-1/2" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
