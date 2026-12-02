export interface StateSeed {
  stateId: string;
  stateName: string;
  stateCode: string;
  region: "North" | "South" | "East" | "West" | "Central";
  country: string;
}

export interface BranchSeed {
  branchId: string;
  branchName: string;
  branchCode: string;
  stateId: string;
  city: string;
  address: string;
  managerName: string;
  status: "ACTIVE" | "INACTIVE";
  /** Relative churn propensity weight for realistic branch variance during seeding */
  churnWeight: number;
}

export const STATES_SEED: StateSeed[] = [
  { stateId: "ST-KA", stateName: "Karnataka", stateCode: "KA", region: "South", country: "India" },
  { stateId: "ST-MH", stateName: "Maharashtra", stateCode: "MH", region: "West", country: "India" },
  { stateId: "ST-TN", stateName: "Tamil Nadu", stateCode: "TN", region: "South", country: "India" },
  { stateId: "ST-TS", stateName: "Telangana", stateCode: "TS", region: "South", country: "India" },
  { stateId: "ST-DL", stateName: "Delhi", stateCode: "DL", region: "North", country: "India" }
];

const STATE_BRANCH_TEMPLATES: Record<string, { cities: string[]; localities: string[]; managers: string[] }> = {
  "ST-KA": {
    cities: ["Bengaluru", "Bengaluru", "Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Belagavi"],
    localities: [
      "Indiranagar 100ft Rd", "Koramangala 4th Block", "MG Road Flagship", "Whitefield ITPL",
      "Jayanagar 3rd Block", "Malleshwaram Circle", "HSR Layout Sector 2", "Electronic City Phase 1",
      "Sadashivanagar", "Hebbal Ring Road", "JP Nagar 6th Phase", "Marathahalli Bridge",
      "Vijayanagar Main", "BTM Layout 2nd Stage", "Yelahanka New Town", "Mysuru Sayyaji Rao Rd",
      "Mysuru Gokulam", "Mangaluru Hampankatta", "Hubballi Vidyanagar", "Belagavi Tilakwadi"
    ],
    managers: [
      "Rohan Kulkarni", "Ananya Rao", "Siddharth Gowda", "Meera Pai", "Karthik Hegde",
      "Divya Shetty", "Pranav Bhat", "Kavya Murthy", "Nikhil Kamath", "Sneha Deshpande",
      "VikramadityaUrs", "Pooja Acharya", "Aditya Shenoy", "Rashmi Naik", "Harishankar Joshi",
      "Nandini Prabhu", "Varun Shastri", "Shruti Kini", "Deepak Patil", "Aishwarya Menon"
    ]
  },
  "ST-MH": {
    cities: ["Mumbai", "Mumbai", "Mumbai", "Pune", "Pune", "Nagpur", "Nashik"],
    localities: [
      "Fort Horniman Circle", "Bandra Kurla Complex", "Nariman Point", "Andheri West Link",
      "Powai Hiranandani", "Lower Parel Peninsula", "Juhu Tara Road", "Colaba Causeway",
      "Thane Ghodbunder", "Navi Mumbai Vashi", "Dadar Shivaji Park", "Goregaon Mindspace",
      "Pune Koregaon Park", "Pune Baner Highway", "Pune Hinjewadi Phase 2", "Pune Camp MG Road",
      "Pune Kothrud", "Nagpur Civil Lines", "Nagpur Dharampeth", "Nashik College Road"
    ],
    managers: [
      "Vikram Malhotra", "Aditi Deshmukh", "Rajeshwari Joshi", "Sameer Gokhale", "Tanvi Kulkarni",
      "Omkar Sawant", "Neha Patwardhan", "Kunal Bhosale", "Rhea Chitale", "Saurabh Phadke",
      "Manasi Ranade", "Tejaswini Apte", "Prasad Deo", "Shreya Paranjpe", "Yashwantrao Shinde",
      "Gauri Kelkar", "Abhishek Pradhan", "Pallavi Dandekar", "Nitin Oak", "Vrinda Sathe"
    ]
  },
  "ST-TN": {
    cities: ["Chennai", "Chennai", "Chennai", "Coimbatore", "Madurai", "Tiruchirappalli"],
    localities: [
      "Anna Salai Mount Rd", "T. Nagar Usman Rd", "Adyar LB Road", "Velachery Bypass",
      "Nungambakkam High Rd", "OMR Sholinganallur", "Guindy Industrial Estate", "Mylapore Luz",
      "Alwarpet TTK Road", "Porur Trunk Road", "Tambaram West", "Ambattur Estate",
      "Coimbatore RS Puram", "Coimbatore Race Course", "Coimbatore Peelamedu", "Madurai KK Nagar",
      "Madurai Anna Nagar", "Trichy Thillai Nagar", "Salem Fairlands", "Erode Perundurai Rd"
    ],
    managers: [
      "Aravind Subramanian", "Lakshmi Narayanan", "Karthikeyan Rajan", "Priyadharshini Iyer", "Senthil Kumar",
      "Vidya Balasubramanian", "Vigneshwaran S", "Deepika Venkatesh", "Ashwin Krishnamurthy", "Janani Sundaram",
      "Praveen Natarajan", "Revathi Srinivasan", "Bala Murugan", "Keerthana Gopalan", "Harishankar Mani",
      "Swathi Parthasarathy", "Manoj Viswanathan", "Anitha Chandrasekhar", "Suresh Ramaswamy", "Nithya Vasudevan"
    ]
  },
  "ST-TS": {
    cities: ["Hyderabad", "Hyderabad", "Hyderabad", "Secunderabad", "Warangal", "Nizamabad"],
    localities: [
      "Banjara Hills Rd 12", "Jubilee Hills Checkpost", "Hitec City Cyber Towers", "Gachibowli Financial Dist",
      "Madhapur Image Hospital", "Begumpet Lifestyle", "Somajiguda Circle", "Kukatpally KPHB",
      "Kondapur Botanical Rd", "Ameerpet X Roads", "Panjagutta Central", "Manikonda Puppalguda",
      "LB Nagar Ring Rd", "Uppal Stadium Rd", "Dilsukhnagar Main", "Secunderabad MG Road",
      "Secunderabad Trimulgherry", "Warangal Hanamkonda", "Warangal Kazipet", "Nizamabad Station Rd"
    ],
    managers: [
      "Srinivas Reddy", "Kavitha Rao", "Prashanth Varma", "Anusha Goud", "Chaitanya Naidu",
      "Sravani Chowdary", "Raghuveer Sharma", "Madhavi Latha", "Narendar Raju", "Bhavana Prasad",
      "Kiranmai Devi", "Tarun Tej", "Sowmya Deshpande", "Venkatesh Mudiraj", "Harika Kotha",
      "Sandeep Kulkarni", "Padma Kumari", "Mahesh Babu R", "Divya Sree", "Akhil Vemuri"
    ]
  },
  "ST-DL": {
    cities: ["New Delhi", "New Delhi", "Delhi", "Dwarka", "Rohini", "Saket"],
    localities: [
      "Connaught Place Block B", "Barakhamba Road", "Nehru Place Commercial", "South Extension II",
      "Greater Kailash I", "Vasant Vihar Basant Lok", "Hauz Khas Enclave", "Chanakyapuri Diplomatic",
      "Karol Bagh Ajmal Khan", "Rajouri Garden Ring Rd", "Janakpuri District Ctr", "Punjabi Bagh Club Rd",
      "Pitampura Netaji Subhash", "Preet Vihar Vikas Marg", "Mayur Vihar Phase 1", "Lajpat Nagar Central",
      "Dwarka Sector 10", "Dwarka Sector 21", "Rohini Sector 7", "Saket Select City"
    ],
    managers: [
      "Siddharth Kapoor", "Meenakshi Khanna", "Rohan Mehra", "Anjali Verma", "Karan Malhotra",
      "Nandini Saxena", "Vivek Arora", "Shweta Bhatia", "Gaurav Chawla", "Simran Kaur",
      "Nikhil Tandon", "Ritu Anand", "Harshvardhan Sethi", "Pooja Bedi", "Amanpreet Gill",
      "Kritika Jain", "Mayank Gupta", "Sonalika Bansal", "Tushar Oberoi", "Esha Duggal"
    ]
  }
};

// Deterministic realistic churn weights across the 20 branches per state (0.35x to 2.2x)
const BRANCH_CHURN_WEIGHTS = [
  0.45, 0.55, 0.70, 0.85, 1.00,
  1.15, 1.35, 1.65, 1.95, 2.20,
  0.60, 0.80, 0.95, 1.10, 1.25,
  1.45, 1.75, 0.50, 0.90, 1.55
];

export function buildBranchesSeed(): BranchSeed[] {
  const branches: BranchSeed[] = [];

  for (const st of STATES_SEED) {
    const tpl = STATE_BRANCH_TEMPLATES[st.stateId];
    for (let i = 0; i < 20; i++) {
      const num = String(i + 1).padStart(3, "0");
      const city = tpl.cities[i % tpl.cities.length];
      const locality = tpl.localities[i];
      const managerName = tpl.managers[i];
      // Vary state-level baseline slightly: DL & MH higher, KA & TN lower
      const stateFactor =
        st.stateId === "ST-DL" ? 1.25 :
        st.stateId === "ST-MH" ? 1.12 :
        st.stateId === "ST-TS" ? 1.00 :
        st.stateId === "ST-TN" ? 0.88 :
        0.78; // ST-KA

      branches.push({
        branchId: `BR-${st.stateCode}-${num}`,
        branchName: `${locality} Branch`,
        branchCode: `${st.stateCode}${num}`,
        stateId: st.stateId,
        city,
        address: `${locality}, ${city}, ${st.stateName}`,
        managerName,
        status: "ACTIVE",
        churnWeight: Math.round(BRANCH_CHURN_WEIGHTS[i] * stateFactor * 100) / 100
      });
    }
  }

  return branches;
}

const CITY_TO_STATE: Record<string, string> = {
  Bengaluru: "ST-KA",
  Mysuru: "ST-KA",
  Mangaluru: "ST-KA",
  Mumbai: "ST-MH",
  Pune: "ST-MH",
  Ahmedabad: "ST-MH",
  Chennai: "ST-TN",
  Hyderabad: "ST-TS",
  Delhi: "ST-DL",
  "New Delhi": "ST-DL",
  Jaipur: "ST-DL",
  Chandigarh: "ST-DL",
  Kolkata: "ST-TN"
};

/**
 * Deterministically assigns each customer to a state & branch such that:
 * - Every customer belongs to exactly 1 active branch and its parent state.
 * - City affinity is honored where applicable.
 * - Churned / high-risk customers follow branch `churnWeight` so branches exhibit realistic churn variance.
 */
export function assignCustomersToHierarchy<T extends { customerId: string; city?: string; accountStatus?: string }>(
  customers: T[],
  branches: BranchSeed[],
  churnMap?: Map<string, boolean>
): Map<string, { stateId: string; branchId: string }> {
  const branchesByState = new Map<string, BranchSeed[]>();
  for (const b of branches) {
    const list = branchesByState.get(b.stateId) || [];
    list.push(b);
    branchesByState.set(b.stateId, list);
  }

  // Prebuild cumulative probability tables per state for churned vs active customers
  const buildCdf = (list: BranchSeed[], isChurned: boolean) => {
    const weights = list.map((b) => (isChurned ? Math.pow(b.churnWeight, 1.65) : 1 / Math.pow(b.churnWeight, 0.25)));
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    return weights.map((w) => {
      acc += w / total;
      return acc;
    });
  };

  const stateCdfs = new Map<string, { churned: number[]; active: number[] }>();
  for (const [stId, list] of branchesByState.entries()) {
    stateCdfs.set(stId, {
      churned: buildCdf(list, true),
      active: buildCdf(list, false)
    });
  }

  const hashId = (id: string): number => {
    let h = 2166136261;
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295;
  };

  const assignments = new Map<string, { stateId: string; branchId: string }>();
  const stateIds = STATES_SEED.map((s) => s.stateId);

  for (let idx = 0; idx < customers.length; idx++) {
    const c = customers[idx];
    const mappedState = (c.city && CITY_TO_STATE[c.city]) || stateIds[idx % stateIds.length];
    const stBranches = branchesByState.get(mappedState) || branches;
    const isChurned = churnMap ? !!churnMap.get(c.customerId) : c.accountStatus === "CHURNED";
    const cdf = stateCdfs.get(mappedState)?.[isChurned ? "churned" : "active"] || [];
    const r = hashId(c.customerId);

    let chosenIdx = cdf.findIndex((p) => r <= p);
    if (chosenIdx < 0) chosenIdx = stBranches.length - 1;
    const chosenBranch = stBranches[chosenIdx];

    assignments.set(c.customerId, {
      stateId: chosenBranch.stateId,
      branchId: chosenBranch.branchId
    });
  }

  return assignments;
}
