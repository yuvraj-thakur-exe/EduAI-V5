import { Chapter, ExamType, SubjectType } from "../components/TestEngine/types";

export const syllabusData: Record<
  ExamType,
  Partial<Record<SubjectType, string[]>>
> = {
  "GATE CS": {
    "General Aptitude": [
      "Verbal Aptitude & Grammar",
      "Quantitative Aptitude",
      "Analytical & Spatial Aptitude",
      "Data Interpretation",
    ],
    "Engineering Mathematics": [
      "Discrete Mathematics & Graph Theory",
      "Linear Algebra",
      "Calculus & Optimization",
      "Probability & Statistics",
    ],
    "Digital Logic": [
      "Boolean Algebra & Logic Gates",
      "Combinational & Sequential Circuits",
      "Number Representations & Computer Arithmetic",
    ],
    "Computer Organization": [
      "Machine Instructions & Addressing Modes",
      "ALU, Data-Path & Control Unit",
      "Instruction Pipelining",
      "Cache & Main Memory Hierarchy",
    ],
    "Data Structures": [
      "Programming in C & Recursion",
      "Arrays, Stacks & Queues",
      "Linked Lists & Trees",
      "Binary Search Trees & Heaps",
      "Graphs & Hashing",
    ],
    Algorithms: [
      "Asymptotic Analysis & Recurrences",
      "Divide and Conquer",
      "Greedy Algorithms",
      "Dynamic Programming",
      "Graph Traversals & Shortest Paths",
      "Sorting & Searching",
    ],
    "Theory of Computation": [
      "Regular Expressions & Finite Automata",
      "Context-Free Languages",
      "Turing Machines & Undecidability",
    ],
    "Compiler Design": [
      "Lexical Analysis & Parsing (LL/LR)",
      "Syntax-Directed Translation",
      "Phases of Compiler",
      "Code Generation & Data-Flow Analysis",
    ],
    "Operating Systems": [
      "Processes, Threads & CPU Scheduling",
      "Synchronization & Deadlocks",
      "Memory Management & Virtual Memory",
      "File Systems & Disk Scheduling",
    ],
    DBMS: [
      "ER Model & Relational Algebra",
      "SQL & Tuple Calculus",
      "Normalization & Functional Dependencies",
      "Transactions & Concurrency Control",
      "Indexing & B+ Trees",
    ],
    "Computer Networks": [
      "ISO/OSI & Data Link Layer",
      "IP Addressing & Subnetting",
      "Routing Algorithms (OSPF, BGP)",
      "Transport Layer (TCP/UDP) & Congestion",
      "Application Protocols (DNS, HTTP, SMTP)",
    ],
  },
  "GATE EC": {
    "General Aptitude": ["Quantitative Aptitude", "Verbal & Analytical Reasoning"],
    "Engineering Mathematics": ["Linear Algebra", "Calculus", "Differential Equations", "Probability & Random Processes"],
    "Network Theory": ["DC & AC Circuit Analysis", "Two-Port Networks", "Transient & Laplace Analysis"],
    "Signals & Systems": ["Continuous & Discrete Signals", "Fourier & Z-Transforms", "Sampling Theorem"],
    "Control Systems": ["Time Response Analysis", "Routh-Hurwitz & Root Locus", "Bode, Nyquist & State Space"],
    "Analog & Digital Electronics": ["Op-Amps & BJT/MOSFET Amplifiers", "Combinational & Sequential Logic"],
  },
  "GATE EE": {
    "General Aptitude": ["Quantitative Aptitude", "Verbal & Analytical Reasoning"],
    "Engineering Mathematics": ["Linear Algebra", "Calculus", "Complex Variables", "Probability"],
    "Network Theory": ["DC Circuits", "Three-Phase AC Circuits", "Network Theorems"],
    "Signals & Systems": ["LTI Systems", "Fourier Series & Transforms", "Sampling Theorem"],
    "Control Systems": ["Feedback & Stability", "Frequency Response", "Controllers & Compensators"],
  },
  "GATE ME": {
    "General Aptitude": ["Quantitative Aptitude", "Verbal & Analytical Reasoning"],
    "Engineering Mathematics": ["Linear Algebra", "Calculus", "Differential Equations", "Numerical Methods"],
    Thermodynamics: ["First Law & Open Systems", "Second Law & Carnot Cycle", "Entropy & Availability"],
    "Fluid Mechanics": ["Fluid Statics & Kinematics", "Bernoulli & Viscous Pipe Flow", "Boundary Layer"],
  },
  "GATE DA": {
    "General Aptitude": ["Quantitative Aptitude", "Data Interpretation"],
    "Engineering Mathematics": ["Probability & Statistics", "Linear Algebra", "Calculus & Optimization"],
    "Data Structures": ["Python Programming & Data Structures", "Trees & Graphs"],
    Algorithms: ["Searching, Sorting & Graph Algorithms", "Dynamic Programming"],
    DBMS: ["Relational Model & SQL", "Data Warehousing"],
    "Machine Learning & AI": ["Supervised & Unsupervised Learning", "Neural Networks", "Search & Logic in AI"],
  },
  "JEE Main": {
    Physics: [
      "Units & Measurements", "Kinematics", "Laws of Motion", "Work, Energy & Power",
      "Rotational Motion", "Gravitation", "Properties of Solids & Liquids", "Thermodynamics",
      "Kinetic Theory of Gases", "Oscillations", "Waves", "Electrostatics", "Capacitors",
      "Current Electricity", "Magnetic Effects of Current", "Magnetism & Matter",
      "Electromagnetic Induction", "Alternating Current", "Electromagnetic Waves",
      "Ray Optics", "Wave Optics", "Dual Nature of Radiation & Matter",
      "Atoms", "Nuclei", "Semiconductor Electronics", "Experimental Skills",
    ],
    Chemistry: [
      "Some Basic Concepts of Chemistry", "Atomic Structure", "Chemical Bonding & Molecular Structure",
      "States of Matter", "Thermodynamics", "Equilibrium", "Redox Reactions", "Solutions",
      "Electrochemistry", "Chemical Kinetics", "Surface Chemistry",
      "Classification of Elements & Periodicity", "Hydrogen", "s-Block Elements",
      "p-Block Elements", "d- & f-Block Elements", "Coordination Compounds",
      "Environmental Chemistry", "General Principles of Metallurgy", "General Organic Chemistry",
      "Hydrocarbons", "Haloalkanes & Haloarenes", "Alcohols, Phenols & Ethers",
      "Aldehydes, Ketones & Carboxylic Acids", "Amines", "Biomolecules",
      "Polymers", "Chemistry in Everyday Life",
    ],
    Mathematics: [
      "Sets", "Relations & Functions", "Complex Numbers", "Quadratic Equations",
      "Matrices", "Determinants", "Permutations & Combinations", "Binomial Theorem",
      "Sequences & Series", "Limits", "Continuity & Differentiability",
      "Applications of Derivatives", "Indefinite Integrals", "Definite Integrals",
      "Differential Equations", "Coordinate Geometry", "Three-Dimensional Geometry",
      "Vector Algebra", "Statistics", "Probability", "Trigonometric Functions",
      "Inverse Trigonometric Functions",
    ],
  },
  "JEE Advanced": {
    Physics: [
      "Mechanics", "Fluid Mechanics", "Elasticity", "Thermodynamics", "Kinetic Theory",
      "Oscillations & Waves", "Electrostatics", "Current Electricity", "Magnetostatics",
      "EMI & AC", "Optics", "Modern Physics", "Experimental Physics",
    ],
    Chemistry: ["Physical Chemistry", "Inorganic Chemistry", "Organic Chemistry"],
    Mathematics: [
      "Algebra", "Trigonometry", "Analytical Geometry (2D & 3D)",
      "Differential Calculus", "Integral Calculus", "Differential Equations", "Probability",
    ],
  },
  BITSAT: {
    Physics: [
      "Units & Measurement", "Laws of Motion", "Work & Energy", "Rotational Motion",
      "Gravitation", "Thermodynamics", "Oscillations & Waves", "Electrostatics",
      "Current Electricity", "Magnetism", "EMI & AC", "Optics", "Modern Physics",
    ],
    Chemistry: [
      "Atomic Structure", "Chemical Bonding", "Thermodynamics", "Equilibrium",
      "Electrochemistry", "Chemical Kinetics", "Organic Chemistry", "Inorganic Chemistry",
    ],
    Mathematics: ["Algebra", "Trigonometry", "Coordinate Geometry", "Calculus", "Vectors", "Probability"],
    "English Proficiency": ["Grammar", "Vocabulary", "Reading Comprehension"],
    "Logical Reasoning": ["Verbal Reasoning", "Non-Verbal Reasoning", "Logical Sequences", "Puzzle Tests"],
  },
  "MHT-CET": {
    Physics: ["Motion", "Laws of Motion", "Gravitation", "Thermal Properties", "Waves", "Electrostatics", "Current Electricity", "Magnetism", "Optics", "Modern Physics"],
    Chemistry: ["Some Basic Concepts", "Structure of Atom", "Chemical Bonding", "Thermodynamics", "Electrochemistry", "Organic Chemistry", "Inorganic Chemistry"],
    Mathematics: ["Algebra", "Trigonometry", "Coordinate Geometry", "Calculus", "Probability", "Vectors"],
  },
  NDA: {
    Mathematics: ["Algebra", "Matrices & Determinants", "Trigonometry", "Analytical Geometry", "Differential Calculus", "Integral Calculus", "Differential Equations", "Vector Algebra", "Statistics", "Probability"],
    "General Ability Test": ["English", "General Knowledge"],
  },
  VITEEE: {
    Physics: ["Mechanics", "Heat & Thermodynamics", "Oscillations & Waves", "Electrostatics", "Magnetism", "Optics", "Modern Physics"],
    Chemistry: ["Physical Chemistry", "Organic Chemistry", "Inorganic Chemistry"],
    Mathematics: ["Algebra", "Trigonometry", "Coordinate Geometry", "Calculus", "Vectors"],
    Biology: ["Taxonomy", "Cell and Molecular Biology", "Reproduction", "Genetics and Evolution", "Human Health and Diseases", "Plant Physiology", "Human Physiology"],
    English: ["Grammar", "Comprehension"],
    Aptitude: ["Data Interpretation", "Logical Thinking", "Quantitative Ability"],
  },
  NEST: {
    Physics: ["Mechanics", "Electricity & Magnetism", "Thermodynamics", "Modern Physics"],
    Chemistry: ["Physical Chemistry", "Organic Chemistry", "Inorganic Chemistry"],
    Mathematics: ["Algebra", "Calculus", "Coordinate Geometry", "Probability"],
    Biology: ["Cell Biology", "Genetics", "Evolution", "Ecology", "Plant Physiology", "Human Physiology"],
  },
  COMEDK: {
    Physics: ["Mechanics", "Thermodynamics", "Electricity", "Magnetism", "Optics", "Modern Physics"],
    Chemistry: ["Physical Chemistry", "Organic Chemistry", "Inorganic Chemistry"],
    Mathematics: ["Algebra", "Trigonometry", "Calculus", "Coordinate Geometry", "Probability"],
  },
  NEET: {
    Physics: [
      "Units and Measurements", "Kinematics", "Laws of Motion", "Work, Energy and Power",
      "Rotational Motion", "Gravitation", "Properties of Matter (Solids & Fluids)",
      "Thermodynamics", "Kinetic Theory", "Oscillations and Waves", "Electrostatics",
      "Current Electricity", "Magnetism and Moving Charges", "Electromagnetic Induction",
      "Alternating Current", "Optics (Ray + Wave)", "Dual Nature of Matter",
      "Atoms and Nuclei", "Semiconductor Electronics",
    ],
    Chemistry: [
      "Some Basic Concepts of Chemistry", "Atomic Structure", "Periodicity", "Chemical Bonding",
      "Thermodynamics", "Equilibrium", "Redox Reactions", "States of Matter", "Hydrogen",
      "s-Block", "p-Block (11th + 12th)", "d and f Block", "Coordination Compounds",
      "Organic Chemistry Basics", "Hydrocarbons", "Haloalkanes & Haloarenes",
      "Alcohols, Phenols, Ethers", "Aldehydes, Ketones, Carboxylic Acids", "Amines",
      "Biomolecules", "Polymers", "Chemistry in Everyday Life", "Solid State",
      "Solutions", "Electrochemistry", "Chemical Kinetics",
    ],
    Biology: [
      "Diversity in Living World", "Structural Organisation in Plants & Animals",
      "Cell Structure and Function", "Plant Physiology", "Human Physiology",
      "Reproduction", "Genetics and Evolution", "Biology and Human Welfare",
      "Biotechnology", "Ecology and Environment",
    ],
  },
  "NEET NTA": {
    Physics: ["Units and Measurements", "Kinematics", "Laws of Motion", "Work, Energy and Power", "Rotational Motion", "Gravitation", "Properties of Matter (Solids & Fluids)", "Thermodynamics", "Kinetic Theory", "Oscillations and Waves", "Electrostatics", "Current Electricity", "Magnetism and Moving Charges", "Electromagnetic Induction", "Alternating Current", "Optics (Ray + Wave)", "Dual Nature of Matter", "Atoms and Nuclei", "Semiconductor Electronics"],
    Chemistry: ["Some Basic Concepts of Chemistry", "Atomic Structure", "Periodicity", "Chemical Bonding", "Thermodynamics", "Equilibrium", "Redox Reactions", "States of Matter", "Hydrogen", "s-Block", "p-Block (11th + 12th)", "d and f Block", "Coordination Compounds", "Organic Chemistry Basics", "Hydrocarbons", "Haloalkanes & Haloarenes", "Alcohols, Phenols, Ethers", "Aldehydes, Ketones, Carboxylic Acids", "Amines", "Biomolecules", "Polymers", "Chemistry in Everyday Life", "Solid State", "Solutions", "Electrochemistry", "Chemical Kinetics"],
    Biology: ["Diversity in Living World", "Structural Organisation in Plants & Animals", "Cell Structure and Function", "Plant Physiology", "Human Physiology", "Reproduction", "Genetics and Evolution", "Biology and Human Welfare", "Biotechnology", "Ecology and Environment"],
  },
  AIIMS: {
    Physics: ["Units and Measurements", "Kinematics", "Laws of Motion", "Work, Energy and Power", "Rotational Motion", "Gravitation", "Thermodynamics", "Electrostatics", "Current Electricity", "Optics (Ray + Wave)", "Dual Nature of Matter"],
    Chemistry: ["Atomic Structure", "Chemical Bonding", "Thermodynamics", "Equilibrium", "Coordination Compounds", "Organic Chemistry Basics", "Biomolecules"],
    Biology: ["Cell Structure and Function", "Plant Physiology", "Human Physiology", "Genetics and Evolution", "Biotechnology", "Ecology and Environment"],
    "General Knowledge": ["Basic General Knowledge (Science + Current Affairs)"],
    "Logical Reasoning": ["Assertion–Reasoning based concepts", "Logical reasoning"],
  },
  JIPMER: {
    Physics: ["Kinematics", "Laws of Motion", "Thermodynamics", "Electrostatics", "Current Electricity", "Optics (Ray + Wave)"],
    Chemistry: ["Atomic Structure", "Chemical Bonding", "Equilibrium", "Organic Chemistry Basics"],
    Biology: ["Cell Structure and Function", "Human Physiology", "Genetics and Evolution", "Ecology and Environment"],
    English: ["English comprehension", "Grammar basics"],
    "Logical Reasoning": ["Logical puzzles"],
  },
  "INI-CET": {
    "All MBBS Subjects": ["Anatomy", "Physiology", "Biochemistry", "Pathology", "Pharmacology", "Microbiology", "Forensic Medicine", "Community Medicine", "Medicine", "Surgery", "Obstetrics & Gynecology", "Pediatrics", "Orthopedics", "Dermatology", "Psychiatry", "Radiology", "Anesthesia"],
  },
  "MHT-CET (PCB)": {
    Physics: ["Kinematics", "Laws of Motion", "Gravitation", "Thermodynamics", "Electrostatics", "Current Electricity", "Optics (Ray + Wave)", "Semiconductor Electronics"],
    Chemistry: ["Atomic Structure", "Chemical Bonding", "Thermodynamics", "Electrochemistry", "Chemical Kinetics", "Coordination Compounds", "Biomolecules"],
    Biology: ["Diversity in Living World", "Cell Structure and Function", "Plant Physiology", "Human Physiology", "Genetics and Evolution", "Biotechnology"],
  },
  "KCET (Med)": {
    Physics: ["NCERT Class 11 Physics", "NCERT Class 12 Physics"],
    Chemistry: ["NCERT Class 11 Chemistry", "NCERT Class 12 Chemistry"],
    Biology: ["NCERT Class 11 Biology", "NCERT Class 12 Biology"],
  },
  "AP EAMCET": {
    Physics: ["Formula-based Mechanics & Electrodynamics", "Optics & Modern Physics"],
    Chemistry: ["Physical + Inorganic focus", "Organic Reaction Mechanisms"],
    Biology: ["NCERT Botany & Zoology"],
  },
};

export const EXAM_DEFAULT_WEIGHTAGE: Record<string, Record<string, "High" | "Medium" | "Low">> = {
  "GATE CS": {
    Algorithms: "High",
    "Data Structures": "High",
    "Operating Systems": "High",
    DBMS: "High",
    "Computer Networks": "High",
    "Engineering Mathematics": "High",
    "General Aptitude": "High",
    "Theory of Computation": "Medium",
    "Digital Logic": "Medium",
    "Computer Organization": "Medium",
    "Compiler Design": "Low",
  },
  "JEE Main": {
    Physics: "High",
    Chemistry: "High",
    Mathematics: "High",
  },
  NEET: {
    Biology: "High",
    Chemistry: "High",
    Physics: "Medium",
  },
};

export const getChaptersForExam = (exam: ExamType): Chapter[] => {
  const examData = syllabusData[exam];
  if (!examData) return [];

  const chapters: Chapter[] = [];
  let idCounter = 1;

  Object.entries(examData).forEach(([subject, subjectChapters]) => {
    (subjectChapters as string[]).forEach((chapterName) => {
      chapters.push({
        id: `${exam.replace(/\s+/g, "")}-${subject}-${idCounter++}`,
        name: chapterName,
        subject: subject as SubjectType,
      });
    });
  });

  return chapters;
};
