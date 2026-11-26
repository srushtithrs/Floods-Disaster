/**
 * AI Services for ResQLink:
 * 1. AI Emergency Classification (priority, category, people count, suggested action)
 * 2. Smart Volunteer Matching (Haversine distance + skill affinity + availability + workload)
 * 3. Resource Shortage Prediction (stock vs active demand & safety thresholds)
 */

const CATEGORY_KEYWORDS = [
  {
    type: "Flood",
    keywords: ["flood", "water", "submerged", "drowning", "river", "lake", "boat", "rain", "overflow", "first floor", "terrace", "roof"],
    defaultAction: "Immediate water rescue boat dispatch, life jackets, and coordinator verification."
  },
  {
    type: "Fire",
    keywords: ["fire", "smoke", "burn", "burning", "flame", "blast", "explosion", "short-circuit", "gas leak", "cylinder"],
    defaultAction: "Dispatch fire suppression unit, respiratory aid, and perimeter evacuation."
  },
  {
    type: "Earthquake",
    keywords: ["earthquake", "quake", "tremor", "collapsed", "rubble", "debris", "building", "cracked", "pinned"],
    defaultAction: "Deploy urban search-and-rescue team with structural stabilization gear."
  },
  {
    type: "Landslide",
    keywords: ["landslide", "mudslide", "mud", "hill", "slope", "rockfall", "blocked road"],
    defaultAction: "Alert road clearance engineers and evacuate adjacent slope residents."
  },
  {
    type: "Medical Emergency",
    keywords: ["injured", "bleeding", "unconscious", "heart", "breath", "pregnant", "ambulance", "insulin", "medicine", "hospital", "fracture", "trauma", "sick"],
    defaultAction: "Dispatch paramedic/medical volunteer with trauma and first-aid kit."
  },
  {
    type: "Food & Water Shortage",
    keywords: ["food", "hungry", "starving", "drinking water", "thirst", "ration", "baby milk", "infant", "shelter", "blanket"],
    defaultAction: "Assign logistics team with drinking water, dry rations, and blankets."
  },
  {
    type: "Missing Person",
    keywords: ["missing", "lost", "cannot find", "separated", "child missing", "elderly missing"],
    defaultAction: "Initiate missing-person alert and coordinate ground search volunteers."
  }
];

const CRITICAL_SIGNALS = [
  "trapped", "drowning", "unconscious", "bleeding heavily", "not breathing",
  "fire", "explosion", "collapsed", "critical", "urgent", "elderly",
  "baby", "infant", "pregnant", "chest pain", "first floor", "roof", "rising fast"
];

const HIGH_SIGNALS = [
  "injured", "stuck", "stranded", "no water", "no food", "smoke",
  "flooded", "urgent", "broken", "medicine", "insulin", "blocked"
];

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20
};

function extractPeopleCount(text, fallback = 1) {
  const lower = (text || "").toLowerCase();
  const digitMatch = lower.match(/\b(\d{1,4})\s*(people|persons|adults|children|kids|workers|residents|family|members|patients|commuters|stranded|trapped)\b/);
  if (digitMatch) return Math.max(1, Number(digitMatch[1]));

  for (const [word, value] of Object.entries(NUMBER_WORDS)) {
    const re = new RegExp(`\\b${word}\\s*(people|persons|adults|children|kids|workers|residents|members|trapped)\\b`);
    if (re.test(lower)) return value;
  }
  return Math.max(1, Number(fallback) || 1);
}

function classifyEmergency({ description = "", emergencyType = "", peopleCount = 1 }) {
  const lower = description.toLowerCase();
  let bestCategory = emergencyType || "Flood";
  let bestScore = 0;
  let matchedReasons = [];

  for (const cat of CATEGORY_KEYWORDS) {
    const hits = cat.keywords.filter((kw) => lower.includes(kw));
    if (hits.length > bestScore) {
      bestScore = hits.length;
      bestCategory = cat.type;
      matchedReasons = hits;
    }
  }

  const extractedPeople = extractPeopleCount(description, peopleCount);
  const criticalHits = CRITICAL_SIGNALS.filter((s) => lower.includes(s));
  const highHits = HIGH_SIGNALS.filter((s) => lower.includes(s));

  let suggestedPriority = "medium";
  if (criticalHits.length > 0 || bestCategory === "Fire" || bestCategory === "Earthquake" || extractedPeople >= 10) {
    suggestedPriority = "critical";
  } else if (highHits.length > 0 || extractedPeople >= 4 || bestCategory === "Flood" || bestCategory === "Medical Emergency") {
    suggestedPriority = "high";
  } else if (lower.length < 20 && extractedPeople <= 1) {
    suggestedPriority = "low";
  }

  const matchedCatObj = CATEGORY_KEYWORDS.find((c) => c.type === bestCategory);
  const baseAction = matchedCatObj
    ? matchedCatObj.defaultAction
    : "Coordinate nearest verified volunteer for rapid assessment.";

  const confidence = Math.min(0.98, Number((0.68 + bestScore * 0.07 + criticalHits.length * 0.05).toFixed(2)));

  return {
    suggestedType: bestCategory,
    suggestedPriority,
    confidence,
    extractedPeopleCount: extractedPeople,
    suggestedAction:
      suggestedPriority === "critical"
        ? `Immediate human review and rescue-team coordination. ${baseAction}`
        : baseAction,
    status: "Awaiting coordinator verification",
    signals: [...new Set([...matchedReasons, ...criticalHits, ...highHits])].slice(0, 6),
    disclaimer: "AI classification supports triage prioritization and does not replace human coordinator dispatch."
  };
}

function haversineKm(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const toRad = (deg) => (Number(deg) * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

function recommendVolunteers(request, volunteers) {
  const reqType = (request.emergency_type || "").toLowerCase();
  const reqDesc = (request.description || "").toLowerCase();

  return volunteers
    .map((vol) => {
      const skillsLower = (vol.skills || "").toLowerCase();
      const distanceKm = haversineKm(request.latitude, request.longitude, vol.latitude, vol.longitude);

      let score = 40;
      if (vol.availability) score += 25;
      else score -= 35;

      if (vol.verified) score += 10;

      // Skill affinity
      const skillTokens = reqType.split(/[\s&/]+/).filter((t) => t.length > 2);
      let skillMatches = 0;
      for (const token of skillTokens) {
        if (skillsLower.includes(token)) skillMatches++;
      }
      if (reqType.includes("medical") && (skillsLower.includes("first aid") || skillsLower.includes("trauma") || skillsLower.includes("medic"))) {
        skillMatches += 2;
      }
      if (reqType.includes("flood") && (skillsLower.includes("boat") || skillsLower.includes("water") || skillsLower.includes("flood"))) {
        skillMatches += 2;
      }
      if ((reqType.includes("food") || reqDesc.includes("water")) && (skillsLower.includes("logistics") || skillsLower.includes("distribution") || skillsLower.includes("shelter"))) {
        skillMatches += 2;
      }
      score += Math.min(25, skillMatches * 10);

      // Distance score
      if (distanceKm !== null) {
        if (distanceKm <= 3) score += 20;
        else if (distanceKm <= 8) score += 12;
        else if (distanceKm <= 15) score += 5;
        else score -= Math.min(20, Math.floor(distanceKm / 5));
      }

      // Active workload penalty
      const activeTasks = Number(vol.active_tasks || 0);
      score -= activeTasks * 12;

      return {
        ...vol,
        distanceKm,
        matchScore: Math.max(5, Math.min(99, Math.round(score))),
        skillMatchCount: skillMatches
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}

function predictResourceShortages(resources, activeRequests) {
  const totalPeopleAffected = activeRequests
    .filter((r) => !["completed", "cancelled", "rejected"].includes(r.status))
    .reduce((sum, r) => sum + Number(r.people_count || 1), 0);

  return resources.map((res) => {
    const qty = Number(res.quantity || 0);
    const threshold = Number(res.min_threshold || 50);
    const cat = (res.category || "").toLowerCase();

    let demandFactor = 1;
    if (cat === "water") demandFactor = 3; // 3 bottles per affected person
    else if (cat === "food") demandFactor = 2;
    else if (cat === "medicine") demandFactor = 0.5;
    else demandFactor = 1;

    const estimatedDemand = Math.ceil(totalPeopleAffected * demandFactor);
    const projectedRemaining = qty - estimatedDemand;

    let riskLevel = "healthy";
    if (qty <= threshold * 0.5 || projectedRemaining <= 0) {
      riskLevel = "critical";
    } else if (qty <= threshold || projectedRemaining < threshold * 0.6) {
      riskLevel = "warning";
    }

    return {
      ...res,
      estimatedDemand,
      projectedRemaining,
      riskLevel
    };
  });
}

module.exports = {
  classifyEmergency,
  recommendVolunteers,
  predictResourceShortages,
  haversineKm
};
