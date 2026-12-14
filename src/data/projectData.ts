import { BusData, ResearchArea, MethodologyStage, SystemComponent, TeamMember, ResearchProblem } from '../types';

export const INITIAL_BUSES: BusData[] = [
  {
    id: 'bus-sx01',
    code: 'SX-01',
    routeNumber: 'SX-01 (Route A • Express)',
    name: 'Solaris Express',
    origin: 'Tech Park Central',
    destination: 'Green Valley Hub',
    rfidUid: 'A3 F2 19 7C',
    occupancy: 'Moderate',
    nextArrivalMinutes: 0,
    scheduledTime: '14:25',
    speedKmh: 34,
    status: 'At Station',
    stops: ['Tech Park Central', 'Solvexis Smart Station', 'Metro Terminal North', 'Green Valley Hub'],
  },
  {
    id: 'bus-ep02',
    code: 'EP-02',
    routeNumber: 'EP-02 (Route B • Metro Feed)',
    name: 'EcoPulse Liner',
    origin: 'East Side Depot',
    destination: 'Solaris Suburb',
    rfidUid: 'B7 4E 82 11',
    occupancy: 'Low',
    nextArrivalMinutes: 6,
    scheduledTime: '14:32',
    speedKmh: 28,
    status: 'En Route',
    stops: ['East Side Depot', 'Solvexis Smart Station', 'Central City Square', 'Solaris Suburb'],
  },
  {
    id: 'bus-vr03',
    code: 'VR-03',
    routeNumber: 'VR-03 (Route C • City Loop)',
    name: 'VoltRunner',
    origin: 'West Ring Plaza',
    destination: 'North Gateway',
    rfidUid: '4C 91 D3 50',
    occupancy: 'Full',
    nextArrivalMinutes: 11,
    scheduledTime: '14:38',
    speedKmh: 35,
    status: 'En Route',
    stops: ['West Ring Plaza', 'Solvexis Smart Station', 'North Gateway'],
  },
  {
    id: 'bus-ag04',
    code: 'AG-04',
    routeNumber: 'AG-04 (Route A • Rapid)',
    name: 'AeroGlide Transit',
    origin: 'Airport Terminal 1',
    destination: 'Financial District',
    rfidUid: 'F0 89 2A 6E',
    occupancy: 'Moderate',
    nextArrivalMinutes: 17,
    scheduledTime: '14:45',
    speedKmh: 42,
    status: 'En Route',
    stops: ['Airport Terminal 1', 'Solvexis Smart Station', 'Financial District'],
  },
];

export const SYSTEM_COMPONENTS: SystemComponent[] = [
  {
    id: 'rfid-reader',
    name: 'High-Frequency RFID Interrogator',
    category: 'rfid',
    shortDesc: 'Automated vehicle detection antenna & transceiver mounted at station approach lane.',
    functionDesc: 'Emits an electromagnetic interrogation field. When a public transit bus with a passive/semi-active RFID transponder enters the station perimeter, the reader extracts the unique UID and payload securely.',
    roleInSolvexis: 'Serves as the primary physical-to-digital sensor bridging approaching vehicles with the local station controller without requiring continuous high-power GPS cellular telemetry.',
    whyItMatters: 'Provides deterministic, zero-latency local proximity verification and operates reliably under overcast skies, rain, and urban canyons where satellite GPS suffers from multipath error.',
    specs: {
      'Operating Frequency': '13.56 MHz / 865–868 MHz (UHF band prototype)',
      'Detection Range': '3.5m – 6.0m calibrated threshold',
      'Protocol Standard': 'ISO/IEC 18000-6C / EPC Class 1 Gen 2',
      'Operating Current': '< 140 mA (active scan pulse)',
    },
  },
  {
    id: 'solar-pv',
    name: 'Monocrystalline Canopy Solar Array',
    category: 'energy',
    shortDesc: 'Roof-integrated photovoltaic modules optimized for low-angle diffuse urban daylight.',
    functionDesc: 'Converts incident solar photon flux into direct electrical current (DC) through semiconductor photovoltaic effect.',
    roleInSolvexis: 'Forms the continuous baseline energy harvesting pillar of the station, powering standby microcontroller circuits and charging the buffer energy bank during daylight hours.',
    whyItMatters: 'Enables decentralized infrastructure autonomy, reducing reliance on the municipal electrical grid for low-power smart features.',
    specs: {
      'Cell Chemistry': 'High-Efficiency Monocrystalline Silicon',
      'Nominal Open Voltage': '18.2V (Series string)',
      'Harvesting Profile': 'Diffuse daylight & direct sunlight capture',
      'MPPT Efficiency': '96.8% via synchronized buck controller',
    },
  },
  {
    id: 'piezo-array',
    name: 'Piezoelectric Kinetic Floor Matrix',
    category: 'energy',
    shortDesc: 'Sub-floor dynamic transducer tiles harvesting mechanical deflection from passenger footsteps.',
    functionDesc: 'Converts cyclic compressive mechanical stress from passenger footfall into high-voltage, low-current AC electrical pulses via lead zirconate titanate (PZT) crystalline matrices.',
    roleInSolvexis: 'Complements solar generation by capturing kinetic energy during peak pedestrian commute hours (morning and evening rush) when passenger density is highest but sunlight may be low.',
    whyItMatters: 'Demonstrates parasitic kinetic energy harvesting in high-traffic civil infrastructure, transforming urban human motion into functional micro-watts for sensor triggers.',
    specs: {
      'Transducer Material': 'PZT-5H Piezoelectric Ceramic Discs',
      'Rectification Stage': 'Schottky Bridge + Low-Loss Capacitor Bank',
      'Activation Threshold': '> 150 N mechanical downward force',
      'Pulse Energy': 'Intermittent kinetic micro-joule bursts per step',
    },
  },
  {
    id: 'energy-management',
    name: 'Hybrid Power Conditioning & Storage Unit',
    category: 'storage',
    shortDesc: 'Multi-input energy combining circuit with ultra-low quiescent battery management.',
    functionDesc: 'Regulates erratic solar voltage and rectified piezoelectric charge pulses, balancing them into a unified low-ripple DC bus feeding the energy buffer.',
    roleInSolvexis: 'Acts as the central energy distribution node, prioritizing critical sensor polling, display refreshing, and sleep-state transitions to prevent blackouts.',
    whyItMatters: 'Without dedicated hybrid conditioning, micro-harvested energy spikes would be lost or degrade sensitive microcontrollers.',
    specs: {
      'Storage Chemistry': 'LiFePO4 / Supercapacitor Hybrid Bank',
      'Quiescent Current': '< 18 µA in deep sleep mode',
      'Protection': 'Over-voltage, under-voltage, thermal throttling',
      'Efficiency': 'Synchronous DC-DC conversion > 91%',
    },
  },
  {
    id: 'controller-mcu',
    name: 'Embedded Station Controller & Logic Hub',
    category: 'control',
    shortDesc: 'Low-power 32-bit RISC-V / ARM microcontroller coordinating sensing and display logic.',
    functionDesc: 'Decodes RFID transponder signals, updates internal arrival tables, calculates estimated dwell time, and executes low-power scheduling routines.',
    roleInSolvexis: 'The "brain" of the station that executes the event loop: Idle Sleep -> Wake on RFID Interrupt -> Read UID -> Update Display Table -> Low Power Sleep.',
    whyItMatters: 'Keeps total station power budget under strict sub-watt limits while maintaining instantaneous responsiveness to arriving buses.',
    specs: {
      'Processor Architecture': '32-bit RISC Core with Dual Low-Power Modes',
      'Clock Frequency': '80 MHz (Dynamic downclocking to 2 MHz in idle)',
      'I/O Protocols': 'UART, SPI, I2C, GPIO Interrupt Vectors',
      'Sleep Consumption': '3.2 µA (RTC active)',
    },
  },
  {
    id: 'display-interface',
    name: 'Low-Power Passenger Information Display (PID)',
    category: 'interface',
    shortDesc: 'High-contrast bistable e-Paper / transflective digital display for commuters.',
    functionDesc: 'Renders arriving bus route numbers, destination names, occupancy levels, and schedule alerts in crisp, direct-sunlight-legible typography.',
    roleInSolvexis: 'Provides the direct human-centred interface where commuters view real-time transit information without needing a smartphone or mobile cellular connection.',
    whyItMatters: 'Ensures equitable, universal public transit accessibility for all passengers, including seniors and non-smartphone users.',
    specs: {
      'Display Technology': 'Bistable Ultra-Low Power Matrix',
      'Power Consumption': '0.0 W during static frame hold (Zero power)',
      'Viewing Angle': '178° Ultra-wide ambient reflection',
      'Update Time': '< 450 ms partial differential refresh',
    },
  },
];

export const RESEARCH_AREAS: ResearchArea[] = [
  {
    id: 'smart-trans',
    index: '01',
    title: 'Smart Transportation',
    subtitle: 'RFID-based localized vehicle detection & deterministic transit updates.',
    description: 'Investigating localized RFID beaconing for public buses as a resilient alternative and supplement to cellular GPS tracking. By placing RFID tags on transit vehicles and interrogators at stations, the station obtains deterministic vehicle arrival events with zero cloud latency.',
    focusPoints: [
      'Near-field & mid-field RFID antenna geometry optimization for road approach corridors',
      'Tag collision arbitration when multiple transit vehicles pull into the bay simultaneously',
      'UID-to-route lookup table storage on low-power local embedded flash memory',
      'Latency benchmarking: Local station detection (<80ms) vs Cloud GPS polling (5–30s)',
    ],
    currentPhase: 'Prototype Hardware Verification & Near-Field Antenna Tuning',
    keyQuestions: [
      'What is the optimal antenna beam angle to prevent false detection of vehicles in opposite lanes?',
      'How does environmental moisture and metal chassis reflection affect tag read reliability?',
    ],
  },
  {
    id: 'renewable-solar',
    index: '02',
    title: 'Renewable Energy Systems',
    subtitle: 'Micro-solar harvesting engineered for decentralized civil infrastructure.',
    description: 'Exploring solar photovoltaic generation integrated into the architectural canopy of public bus shelters. The research focuses on maximizing energy yield during overcast monsoon conditions and low-light dawn/dusk hours.',
    focusPoints: [
      'Low-irradiance MPPT (Maximum Power Point Tracking) algorithms tailored for small arrays',
      'Thermal dissipation design for roof canopy integrations in high-temperature climates',
      'Self-cleaning hydrophobic glass coatings to reduce dust degradation in urban settings',
      'Dynamic power partitioning between sensor polling and display refresh cycles',
    ],
    currentPhase: 'Outdoor Insolation Characterization & Power Curve Modeling',
    keyQuestions: [
      'Can a compact 40W–80W canopy panel sustain 24-hour baseline station sensing in monsoon periods?',
      'What is the degradation rate of output power under typical urban particulate deposition?',
    ],
  },
  {
    id: 'piezo-harvesting',
    index: '03',
    title: 'Piezoelectric Energy Harvesting',
    subtitle: 'Capturing mechanical kinetic energy from pedestrian foot pressure.',
    description: 'Investigating the viability of converting dynamic mechanical compression from passenger foot traffic into auxiliary electrical energy. PZT ceramic discs embedded below high-traffic walkway zones generate voltage pulses with every step.',
    focusPoints: [
      'Mechanical strain amplification mechanisms (lever and bridge plate geometries)',
      'High-efficiency AC-DC synchronous rectification without diode voltage drop penalties',
      'Pedestrian footfall density analysis across transit peak hours vs off-peak periods',
      'Durability and fatigue life testing of piezoelectric ceramic elements under cyclic load',
    ],
    currentPhase: 'Bench-Scale Mechanical Testing & Energy Harvester Circuit Prototyping',
    keyQuestions: [
      'How many steps are required to power a single RFID interrogation cycle or display update?',
      'What mechanical casing design protects the ceramic discs from excessive shock while transmitting sufficient deflection?',
    ],
  },
  {
    id: 'sustainable-infra',
    index: '04',
    title: 'Sustainable Infrastructure',
    subtitle: 'Decentralized, grid-independent low-power architectures for urban transit.',
    description: 'Examining how public amenities can transition from passive power consumers to self-sustaining micro-nodes. By combining micro-harvesting with sub-milliwatt embedded hardware, Solvexis Smart Station demonstrates energy-aware civil design.',
    focusPoints: [
      'Life-cycle assessment of hybrid solar-piezoelectric station installations',
      'Modular retrofit compatibility with standard municipal bus shelter structures',
      'Decentralized resilience: station continues to inform commuters even during citywide grid blackouts',
      'Low-maintenance energy storage chemistry selection (LiFePO4 safety & thermal longevity)',
    ],
    currentPhase: 'Modular Structural Architecture & Energy Balance Simulation',
    keyQuestions: [
      'What is the payback period and maintenance interval for decentralized energy harvesting nodes?',
      'How does localized infrastructure reduce overall municipal carbon footprint?',
    ],
  },
  {
    id: 'human-centred-design',
    index: '05',
    title: 'Human-Centred Design',
    subtitle: 'Clarity, accessibility, and visual legibility in public commuter interfaces.',
    description: 'Focusing on how information is communicated to diverse transit users. The interface prioritizes high optical contrast, clear typography, multi-lingual adaptability, and glanceable arrival statuses.',
    focusPoints: [
      'Optical legibility under harsh direct sunlight and low-light nighttime environments',
      'Information hierarchy: Route Number > Destination > Dwell Status > Energy Status',
      'Universal accessibility for elderly commuters and passengers without personal smartphones',
      'Cognitive load reduction during crowded transit station waiting periods',
    ],
    currentPhase: 'UI Legibility Testing & Commuter Glance-Time Optimization',
    keyQuestions: [
      'What font weight and contrast ratio minimizes passenger reading time to under 1.5 seconds?',
      'How can station status (e.g. "Arriving in 2 min") be communicated intuitively without sensory clutter?',
    ],
  },
];

export const METHODOLOGY_STAGES: MethodologyStage[] = [
  {
    id: 'stage-1',
    number: '01',
    title: 'Problem Identification',
    shortDesc: 'Formulating the core transit information & energy dependence challenges.',
    details: 'Conducted field observations of municipal bus stops. Identified two fundamental friction points: commuters frequently face uncertainty regarding bus arrivals without active smartphones, while existing smart kiosks demand continuous grid power.',
    deliverables: ['Problem Formulation Matrix', 'Commuter Needs Assessment', 'Energy Constraint Baseline'],
    status: 'Completed',
  },
  {
    id: 'stage-2',
    number: '02',
    title: 'Literature & System Research',
    shortDesc: 'Reviewing RFID telemetry, solar canopy kinetics, and piezoelectric physics.',
    details: 'Analyzed prior academic literature on ultra-low-power microcontrollers, electromagnetic near-field RFID antenna characteristics, and lead-zirconate-titanate (PZT) mechanical harvesting efficiency.',
    deliverables: ['State-of-the-Art Review', 'Comparative Technology Evaluation', 'Energy Harvesting Feasibility Study'],
    status: 'Completed',
  },
  {
    id: 'stage-3',
    number: '03',
    title: 'System & Architecture Design',
    shortDesc: 'Engineering the block diagrams, power conditioning circuits, and state logic.',
    details: 'Designed the complete system topology separating the energy domain (solar + piezo -> power management -> storage) from the information domain (bus -> RFID -> MCU -> passenger display).',
    deliverables: ['Block Diagrams & Schematics', 'Power Budget Calculations', 'State Transition Machine'],
    status: 'Completed',
  },
  {
    id: 'stage-4',
    number: '04',
    title: 'Hardware & Prototype Assembly',
    shortDesc: 'Physical realization of the scale model with embedded sensors and circuitry.',
    details: 'Assembled the benchtop physical prototype incorporating an active RFID interrogator, calibrated solar cell module, spring-loaded piezoelectric floor tile assembly, and bistable display interface.',
    deliverables: ['Bench Prototype Unit', 'Embedded Firmware v1.0', 'Mechanical Scale Enclosure'],
    status: 'Completed',
  },
  {
    id: 'stage-5',
    number: '05',
    title: 'Laboratory Testing & Benchmarking',
    shortDesc: 'Validating RFID detection distance, voltage pulse profiles, and power budgets.',
    details: 'Conducted controlled laboratory trials testing vehicle approach speeds, tag reading accuracy across angles, solar IV curves under variable lux, and footstep pressure pulse rectification.',
    deliverables: ['Oscilloscope Signal Waveforms', 'RFID Range Verification Report', 'Current Draw Profiles'],
    status: 'In Progress',
  },
  {
    id: 'stage-6',
    number: '06',
    title: 'System Iteration & Optimization',
    shortDesc: 'Refining power management sleep states and tag anti-collision algorithms.',
    details: 'Fine-tuning microcontroller wake-on-interrupt routines to minimize standby quiescent draw and optimizing the mechanical piezo flexure plate for enhanced energy transfer per step.',
    deliverables: ['Firmware v1.2 Low-Power Patch', 'Mechanical Deflection Revision 2', 'Thermal Analysis'],
    status: 'In Progress',
  },
  {
    id: 'stage-7',
    number: '07',
    title: 'Synthesis & Technical Reporting',
    shortDesc: 'Documenting experimental outcomes, limitations, and future scalability scope.',
    details: 'Compiling peer-reviewable technical reports, open documentation, and engineering guidelines for municipal transit engineers and research reviewers.',
    deliverables: ['Comprehensive Engineering Report', 'CAD & Schematic Repository', 'Public Documentation Portal'],
    status: 'Continuous',
  },
];

export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'affan-adil',
    name: 'Affan Adil',
    role: 'Project Lead & Student Innovator (Class VIII)',
    contribution: 'End-to-end conceptualization, mechanical layout, hybrid solar-piezoelectric energy system design, passive RFID vehicle tracking architecture, and core firmware implementation.',
    areaOfFocus: 'Renewable Micro-Harvesting · RFID Telemetry · Embedded State Logic · Civic Transit Ergonomics',
    bio: 'A passionate young student innovator from Class VIII at PM Shri Jawahar Navodaya Vidyalaya. Affan led the concept and development of the Solvexis Smart Station transit shelter prototype in the school Atal Tinkering Lab alongside team member Sudipta Soren to solve commuter waiting uncertainty and eliminate grid power dependency.',
    toolsUsed: ['Embedded C', 'Solar MPPT Prototyping', 'Piezo Transducer Tuning', 'RFID Interrogators', '3D CAD & Mechanical Modeling', 'Sensor Benchmarking'],
    portfolioUrl: 'https://affanadil.lovable.app/',
  },
  {
    id: 'sudipta-soren',
    name: 'Sudipta Soren',
    role: 'Team Member & Co-Builder (ATL Student Team)',
    contribution: 'Hardware assembly, prototype integration, sensor wiring verification, solar and piezoelectric bench testing support, and exhibition demonstration alongside Affan Adil.',
    areaOfFocus: 'Prototype Fabrication · Circuit Wiring · Energy Bench Testing · Field Demonstration',
    bio: 'Dedicated student team member working alongside Affan Adil at PM Shri Jawahar Navodaya Vidyalaya Atal Tinkering Lab. Sudipta Soren contributes hands-on physical hardware assembly, breadboard and sensor wiring validation, and exhibition demonstration support for the Solvexis Smart Station prototype.',
    toolsUsed: ['Prototype Assembly', 'Hardware Wiring', 'Sensor Verification', 'Solar & Piezo Bench Testing', 'Exhibition Demo'],
  },
  {
    id: 'mrinmoy-chowhan',
    name: 'Mrinmoy Chowhan',
    role: 'Project Mentor & Helper (ATL Lab Mentor)',
    contribution: 'Technical guidance, laboratory safety supervision, scientific methodology review, hardware troubleshooting assistance, and ATL resource facilitation.',
    areaOfFocus: 'ATL Mentorship · Hardware Debugging · Scientific Methodology · Prototyping Safety',
    bio: 'Atal Tinkering Lab (ATL) Mentor who guided and assisted Affan Adil and Sudipta Soren throughout the experimentation, rapid prototyping, component sourcing, and testing phases of the Solvexis Smart Station project at PM Shri Jawahar Navodaya Vidyalaya.',
    toolsUsed: ['Lab Instrumentation', 'Electronics Debugging', 'Technical Mentorship', 'Rapid Prototyping Guidance'],
    portfolioUrl: 'https://mrinmoychowhan.lovable.app/',
  },
];

export const RESEARCH_PROBLEMS: ResearchProblem[] = [
  {
    id: 'problem-1',
    number: '01',
    code: 'PRB-INFO-01',
    title: 'Lack of real-time bus information',
    category: 'telematics',
    categoryLabel: 'Commuter Telematics',
    coreProblem: 'Passengers at many bus stops cannot easily check whether a bus has arrived or is approaching, causing uncertainty and waiting.',
    solution: 'RFID-based bus identification and a local website that updates bus status when a registered bus is detected.',
    technicalMechanism: 'Automated 13.56 MHz RFID interrogation trigger updates the embedded ESP8266 local SQLite / volatile bus arrival registry within < 100 ms.',
    hardwareStack: ['RC522 RFID Interrogator', 'Passive Vehicle Transponders', 'ESP8266 Microcontroller', 'Local HTTP Web Server'],
    statusQuoDeficit: 'Blind waiting without ETA visibility, leading to missed transfers, safety concerns during evening hours, and commuter frustration.',
    solvexisAdvantage: 'Real-time arrival notification flashed instantly on the local shelter dashboard without requiring external telecommunications towers.',
    impactMetrics: {
      scope: 'Commuter Experience',
      feasibility: 'High (Fully Prototyped)',
      stage: 'Operational in Lab'
    }
  },
  {
    id: 'problem-2',
    number: '02',
    code: 'PRB-PWR-02',
    title: 'Dependence on conventional electricity',
    category: 'energy',
    categoryLabel: 'Power Autonomy',
    coreProblem: 'Electronic facilities at bus stations require power, which may be costly or difficult to access in some locations.',
    solution: 'Explore solar and piezoelectric energy harvesting to supplement the energy needs of station electronics.',
    technicalMechanism: 'Dual-path micro-generation combining rooftop photovoltaic yield with flooring kinetic compression transducers feeding a regulated lithium storage buffer.',
    hardwareStack: ['Monocrystalline Solar Canopy', 'Piezoelectric Ceramic Discs', 'Full-Wave Bridge Rectifier', 'TP4056 Battery Management Unit'],
    statusQuoDeficit: 'Standard transit stops require expensive grid trenching ($1,500–$5,000/stop) or remain completely non-electrified dark shelters.',
    solvexisAdvantage: 'Decentralized off-grid micro-harvesting powers sensor logic, local micro-AP, and OLED arrival indicators autonomously.',
    impactMetrics: {
      scope: 'Energy Decarbonization',
      feasibility: 'High (Solar) / Research (Piezo)',
      stage: 'Hybrid Benchtop Setup'
    }
  },
  {
    id: 'problem-3',
    number: '03',
    code: 'PRB-NET-03',
    title: 'Limited digital infrastructure in rural areas',
    category: 'connectivity',
    categoryLabel: 'Edge Infrastructure',
    coreProblem: 'Rural and remote bus stops may lack advanced passenger-information systems or reliable internet connectivity.',
    solution: 'A local Wi-Fi hotspot and locally hosted dashboard can provide information without requiring continuous internet access, within the station\'s Wi-Fi range.',
    technicalMechanism: 'ESP8266 configured in SoftAP (Access Point) mode broadcasts an open local SSID ("Solvexis-Station") with an embedded zero-bandwidth Web Server.',
    hardwareStack: ['ESP8266 SoftAP Engine', 'Internal SPIFFS / LittleFS Flash', 'Captive Portal DNS Responder', 'Low-power 2.4 GHz RF Antenna'],
    statusQuoDeficit: 'Cloud-dependent smart transit systems collapse completely in cellular dead zones or during regional network outages.',
    solvexisAdvantage: '100% autonomous edge functionality: any passenger smartphone within 30-50m radius connects and views live arrivals with zero cellular data.',
    impactMetrics: {
      scope: 'Civic Inclusivity',
      feasibility: 'High (Implemented)',
      stage: 'Field Verified'
    }
  },
  {
    id: 'problem-4',
    number: '04',
    code: 'PRB-IDENT-04',
    title: 'Difficulty identifying the correct bus',
    category: 'identification',
    categoryLabel: 'Fleet Identification',
    coreProblem: 'At busy or unfamiliar bus stops, passengers may struggle to identify a particular bus, especially when multiple services arrive around the same time.',
    solution: 'Registered RFID tags can help identify participating buses and associate them with their corresponding information.',
    note: 'The current prototype identifies tagged buses; it does not independently determine their routes or destinations.',
    technicalMechanism: 'Unique 4-byte / 7-byte UID hardware serialization mapped against local lookup dictionary displaying bus name, registered service, and arrival timestamp.',
    hardwareStack: ['Mifare Classic 1K RFID Tags', 'Fixed Canopy RFID Reader', 'Hardware Interrupt Signal Pin', 'Local Identifier Registry'],
    statusQuoDeficit: 'Visual confusion during peak hours, crowding around bus doors, and passengers boarding the wrong vehicle on overlapping route corridors.',
    solvexisAdvantage: 'Deterministic machine verification: unambiguous identification of each arriving vehicle instantly confirmed on station display and phone screen.',
    impactMetrics: {
      scope: 'Fleet Clarity',
      feasibility: 'High (Prototype Validated)',
      stage: 'Active Identification'
    }
  },
  {
    id: 'problem-5',
    number: '05',
    code: 'PRB-COMM-05',
    title: 'Inconvenient access to transport information',
    category: 'telematics',
    categoryLabel: 'Commuter Ergonomics',
    coreProblem: 'Passengers may have to ask other people or depend on manual announcements to obtain bus-related information.',
    solution: 'A simple local dashboard can make available bus-status information accessible through a phone connected to the station\'s network.',
    technicalMechanism: 'Responsive HTTP HTML/CSS/JS payload served directly from microcontroller flash memory to any connected browser without requiring app installation.',
    hardwareStack: ['AsyncWebServer Micro-Stack', 'Lightweight Browser Engine', 'Dynamic AJAX Polling Endpoint', 'OLED Station Auxiliary Display'],
    statusQuoDeficit: 'Dependence on word-of-mouth hearsay, damaged paper timetables, or garbled speaker announcements that exclude hearing-impaired commuters.',
    solvexisAdvantage: 'Direct, personal, silent, accessible digital readout accessible on passenger handheld devices with zero app install friction.',
    impactMetrics: {
      scope: 'Accessibility',
      feasibility: 'High (Operational)',
      stage: 'Active Web Dashboard'
    }
  },
  {
    id: 'problem-6',
    number: '06',
    code: 'PRB-RENEW-06',
    title: 'Underexplored opportunities for local renewable energy',
    category: 'energy',
    categoryLabel: 'Urban Energy Surfaces',
    coreProblem: 'Bus shelters and public transport infrastructure offer potential surfaces and locations for small-scale renewable energy systems.',
    solution: 'Investigate solar panels and piezoelectric harvesting as possible supplementary energy sources for low-power station electronics.',
    note: 'Piezoelectric generation would need practical testing to establish whether its output is useful for the intended application.',
    technicalMechanism: 'Dual-surface kinetic-photovoltaic exploration assessing ambient horizontal solar irradiance and footfall impulse voltage generation potential.',
    hardwareStack: ['Solar Tracking Bracket (SunTrack)', 'Piezo Floor Mat Harness (StepVolt)', 'Schottky Energy Harvesting IC', 'Ultracapacitor Bank'],
    statusQuoDeficit: 'Thousands of municipal bus shelters remain passive metal sheds with zero micro-power contribution to local infrastructure.',
    solvexisAdvantage: 'Transforms passive civic canopies and pedestrian walkways into active micro-power generators supporting low-power IoT circuits.',
    impactMetrics: {
      scope: 'Sustainability Frontier',
      feasibility: 'Moderate (Solar High / Piezo Experimental)',
      stage: 'Lab Investigation'
    }
  }
];

export const PROJECT_CONTACT = {
  email: 'pedomatrix@gmail.com',
  school: 'PM Shri Jawahar Navodaya Vidyalaya',
  lab: 'Atal Tinkering Lab (ATL)',
  creator: 'Affan Adil (Class VIII)',
  teamMember: 'Sudipta Soren (ATL Team Member)',
  mentor: 'Mrinmoy Chowhan (ATL Mentor)',
  location: 'Atal Tinkering Lab · PM Shri JNV, India',
};

export interface BomItem {
  id: string;
  part: string;
  spec: string;
  qty: number;
  unitCostInr: number;
  subsystem: 'Telemetry' | 'Controller' | 'Energy' | 'Feedback & UI';
  status: 'Working Prototype' | 'Experimental Add-On';
}

export const HARDWARE_BOM: BomItem[] = [
  {
    id: 'bom-1',
    part: 'NodeMCU ESP8266 (ESP-12E)',
    spec: '3.3V Wi-Fi SoftAP + SPI/I2C MCU',
    qty: 1,
    unitCostInr: 320,
    subsystem: 'Controller',
    status: 'Working Prototype',
  },
  {
    id: 'bom-2',
    part: 'MFRC522 RFID Reader Module',
    spec: '13.56 MHz SPI + Passive Keychain/Card Tags',
    qty: 1,
    unitCostInr: 180,
    subsystem: 'Telemetry',
    status: 'Working Prototype',
  },
  {
    id: 'bom-3',
    part: 'Passive Mifare 1K RFID Cards',
    spec: '13.56 MHz Bus Fleet Identifiers (4-byte UID)',
    qty: 5,
    unitCostInr: 25,
    subsystem: 'Telemetry',
    status: 'Working Prototype',
  },
  {
    id: 'bom-4',
    part: 'Mini Monocrystalline Solar Panel',
    spec: '6V / 5W Canopy Test PV Module',
    qty: 1,
    unitCostInr: 480,
    subsystem: 'Energy',
    status: 'Working Prototype',
  },
  {
    id: 'bom-5',
    part: 'Piezo Ceramic Discs (35mm PZT)',
    spec: 'Sub-floor kinetic pulse array + 1N5819 Schottky bridge',
    qty: 8,
    unitCostInr: 30,
    subsystem: 'Energy',
    status: 'Experimental Add-On',
  },
  {
    id: 'bom-6',
    part: 'TP4056 + 18650 Li-ion / LiFePO4 Cell',
    spec: 'Charge protection + 5V/3.3V AMS1117 regulator',
    qty: 1,
    unitCostInr: 380,
    subsystem: 'Energy',
    status: 'Working Prototype',
  },
  {
    id: 'bom-7',
    part: '0.96" OLED I2C + Status LEDs + Buzzer',
    spec: 'Local station display + Green/Red LED + 5V active buzzer',
    qty: 1,
    unitCostInr: 260,
    subsystem: 'Feedback & UI',
    status: 'Working Prototype',
  },
  {
    id: 'bom-8',
    part: 'Breadboard, Jumper Harness & Shelter Frame',
    spec: 'Acrylic/foamboard bus canopy + wiring kit',
    qty: 1,
    unitCostInr: 650,
    subsystem: 'Feedback & UI',
    status: 'Working Prototype',
  },
];

export interface WiringPinRow {
  module: string;
  modulePin: string;
  espPin: string;
  gpio: string;
  signalRole: string;
}

export const WIRING_PINOUT: WiringPinRow[] = [
  { module: 'MFRC522 RFID', modulePin: '3.3V', espPin: '3V3', gpio: 'Power', signalRole: '3.3V Regulated Supply (Never 5V)' },
  { module: 'MFRC522 RFID', modulePin: 'RST', espPin: 'D3', gpio: 'GPIO0', signalRole: 'Hardware Reset Trigger' },
  { module: 'MFRC522 RFID', modulePin: 'GND', espPin: 'GND', gpio: 'Ground', signalRole: 'Common Reference Ground' },
  { module: 'MFRC522 RFID', modulePin: 'MISO', espPin: 'D6', gpio: 'GPIO12', signalRole: 'SPI Master In Slave Out' },
  { module: 'MFRC522 RFID', modulePin: 'MOSI', espPin: 'D7', gpio: 'GPIO13', signalRole: 'SPI Master Out Slave In' },
  { module: 'MFRC522 RFID', modulePin: 'SCK', espPin: 'D5', gpio: 'GPIO14', signalRole: 'SPI Clock Bus' },
  { module: 'MFRC522 RFID', modulePin: 'SDA (SS)', espPin: 'D8', gpio: 'GPIO15', signalRole: 'SPI Chip Select (CS)' },
  { module: 'Active Buzzer', modulePin: '+ Signal', espPin: 'D1', gpio: 'GPIO5', signalRole: 'Chime / Denied Tone Pulse' },
  { module: 'Status LEDs', modulePin: 'Green / Red', espPin: 'D2 / D4', gpio: 'GPIO4 / GPIO2', signalRole: 'Verified vs Unknown Tag Indicator' },
  { module: 'OLED / Display', modulePin: 'SDA / SCL', espPin: 'D2 / D1 (I2C)', gpio: 'GPIO4 / GPIO5', signalRole: 'Optional I2C Local Shelter Readout' },
  { module: 'Solar + Piezo Bank', modulePin: 'OUT+ / OUT-', espPin: 'VIN / GND', gpio: 'Power Rail', signalRole: 'Regulated 5V Buffer Feed via TP4056' },
];

