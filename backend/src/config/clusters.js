/**
 * Cluster configuration driving all generic ERP modules (Stock, Attendance,
 * Production, Quality, Workflow, Reports) without duplicating code per cluster.
 */
const CLUSTERS = {
  pottery: {
    id: 'pottery',
    nameEn: 'Pottery',
    nameTa: 'மண்பாண்டம்',
    defaultOutputUnit: 'pot',
    defaultOutputUnitTa: 'பானை',
    supportsBatchAndExpiry: false,
    categories: [
      {
        key: 'clay',
        nameEn: 'Clay',
        nameTa: 'களிமண்',
        isLoadResource: false,
        defaultUnit: 'kg',
      },
      {
        key: 'colouring_finishing',
        nameEn: 'Colouring & Finishing Materials',
        nameTa: 'வண்ணம் மற்றும் மெருகூட்டல் பொருட்கள்',
        isLoadResource: false,
        defaultUnit: 'litre',
      },
      {
        key: 'firing_resources',
        nameEn: 'Firing Resources',
        nameTa: 'சூளை எரிபொருட்கள்',
        isLoadResource: true,
        defaultUnit: 'load',
      },
      {
        key: 'equipments',
        nameEn: 'Equipments',
        nameTa: 'உபகரணங்கள்',
        isLoadResource: false,
        defaultUnit: 'piece',
      },
      {
        key: 'packing_materials',
        nameEn: 'Packing Materials',
        nameTa: 'பேக்கிங் பொருட்கள்',
        isLoadResource: false,
        defaultUnit: 'bundle',
      },
      {
        key: 'transportation',
        nameEn: 'Transportation',
        nameTa: 'போக்குவரத்து',
        isLoadResource: true,
        defaultUnit: 'load',
      },
    ],
    workflowStages: [
      { key: 'clay_preparation', nameEn: 'Clay Preparation', nameTa: 'களிமண் தயாரிப்பு' },
      { key: 'wheel_throwing', nameEn: 'Wheel Throwing / Shaping', nameTa: 'சக்கர வடிவமைப்பு' },
      { key: 'drying', nameEn: 'Sun / Shade Drying', nameTa: 'உலர்த்துதல்' },
      { key: 'kiln_firing', nameEn: 'Kiln Firing', nameTa: 'சூளை சுடுதல்' },
      { key: 'finishing', nameEn: 'Colouring & Finishing', nameTa: 'வண்ணம் பூசுதல்' },
      { key: 'packing', nameEn: 'Packing', nameTa: 'பேக்கிங்' },
    ],
  },

  weaving: {
    id: 'weaving',
    nameEn: 'Weaving',
    nameTa: 'நெசவு',
    defaultOutputUnit: 'piece',
    defaultOutputUnitTa: 'துணி / சேலை',
    supportsBatchAndExpiry: false,
    categories: [
      {
        key: 'raw_yarn_fibre',
        nameEn: 'Raw Yarn/Fibre',
        nameTa: 'மூல நூல் / நார்',
        isLoadResource: false,
        defaultUnit: 'kg',
      },
      {
        key: 'dyes_chemicals',
        nameEn: 'Dyes & Chemicals',
        nameTa: 'சாயங்கள் & இரசாயனங்கள்',
        isLoadResource: false,
        defaultUnit: 'litre',
      },
      {
        key: 'looms_equipments',
        nameEn: 'Looms & Equipments',
        nameTa: 'தறிகள் & உபகரணங்கள்',
        isLoadResource: false,
        defaultUnit: 'unit',
      },
      {
        key: 'packing',
        nameEn: 'Packing',
        nameTa: 'பேக்கிங்',
        isLoadResource: false,
        defaultUnit: 'bundle',
      },
      {
        key: 'transportation',
        nameEn: 'Transportation',
        nameTa: 'போக்குவரத்து',
        isLoadResource: true,
        defaultUnit: 'load',
      },
    ],
    workflowStages: [
      { key: 'yarn_winding', nameEn: 'Yarn Winding', nameTa: 'நூல் சுற்றுதல்' },
      { key: 'dyeing', nameEn: 'Dyeing', nameTa: 'சாயமிடுதல்' },
      { key: 'warping', nameEn: 'Warping', nameTa: 'பாவு ஓட்டுதல்' },
      { key: 'weaving', nameEn: 'Loom Weaving', nameTa: 'தறி நெசவு' },
      { key: 'finishing', nameEn: 'Trimming & Finishing', nameTa: 'இறுதி மெருகூட்டல்' },
      { key: 'packing', nameEn: 'Packing', nameTa: 'பேக்கிங்' },
    ],
  },

  foods: {
    id: 'foods',
    nameEn: 'Rural Homemade Foods',
    nameTa: 'கிராமப்புற வீட்டு உணவுகள்',
    defaultOutputUnit: 'pack',
    defaultOutputUnitTa: 'பொட்டலம்',
    supportsBatchAndExpiry: true,
    categories: [
      {
        key: 'raw_ingredients',
        nameEn: 'Raw Ingredients',
        nameTa: 'மூலப்பொருட்கள்',
        isLoadResource: false,
        trackBatchExpiry: true,
        defaultUnit: 'kg',
      },
      {
        key: 'drying_cooking_resources',
        nameEn: 'Drying/Cooking Resources',
        nameTa: 'உலர்த்தல் & சமையல் எரிபொருட்கள்',
        isLoadResource: true,
        defaultUnit: 'load',
      },
      {
        key: 'equipments',
        nameEn: 'Equipments',
        nameTa: 'உபகரணங்கள்',
        isLoadResource: false,
        defaultUnit: 'piece',
      },
      {
        key: 'packaging',
        nameEn: 'Packaging',
        nameTa: 'பேக்கேஜிங்',
        isLoadResource: false,
        trackBatchExpiry: true,
        defaultUnit: 'pack',
      },
      {
        key: 'transportation',
        nameEn: 'Transportation',
        nameTa: 'போக்குவரத்து',
        isLoadResource: true,
        defaultUnit: 'load',
      },
    ],
    workflowStages: [
      { key: 'cleaning_sorting', nameEn: 'Cleaning & Sorting', nameTa: 'சுத்தம் & தரம் பிரித்தல்' },
      { key: 'cooking_drying', nameEn: 'Cooking / Solar Drying', nameTa: 'சமையல் / உலர்த்துதல்' },
      { key: 'cooling_grinding', nameEn: 'Cooling & Processing', nameTa: 'ஆறவைத்தல் & அரைத்தல்' },
      { key: 'quality_testing', nameEn: 'Hygiene & Quality Check', nameTa: 'தரம் & சுகாதார சோதனை' },
      { key: 'packaging_labelling', nameEn: 'Batch Packaging & Labelling', nameTa: 'தொகுதி பேக்கேஜிங் & லேபிள்' },
    ],
  },

  woodworks: {
    id: 'woodworks',
    nameEn: 'Woodworks',
    nameTa: 'மரவேலை',
    defaultOutputUnit: 'piece',
    defaultOutputUnitTa: 'பொருள்',
    supportsBatchAndExpiry: false,
    categories: [
      {
        key: 'timber',
        nameEn: 'Timber',
        nameTa: 'மரம்',
        isLoadResource: false,
        defaultUnit: 'cft',
      },
      {
        key: 'polish_varnish_hardware',
        nameEn: 'Polish/Varnish/Hardware',
        nameTa: 'பாலிஷ், வார்னிஷ் & வன்பொருள்',
        isLoadResource: false,
        defaultUnit: 'litre',
      },
      {
        key: 'tools_machinery',
        nameEn: 'Tools & Machinery',
        nameTa: 'கருவிகள் & இயந்திரங்கள்',
        isLoadResource: false,
        defaultUnit: 'piece',
      },
      {
        key: 'packing',
        nameEn: 'Packing',
        nameTa: 'பேக்கிங்',
        isLoadResource: false,
        defaultUnit: 'bundle',
      },
      {
        key: 'transportation',
        nameEn: 'Transportation',
        nameTa: 'போக்குவரத்து',
        isLoadResource: true,
        defaultUnit: 'load',
      },
    ],
    workflowStages: [
      { key: 'seasoning_cutting', nameEn: 'Timber Seasoning & Cutting', nameTa: 'மரம் பதப்படுத்துதல் & வெட்டுதல்' },
      { key: 'carving_shaping', nameEn: 'Carving & Shaping', nameTa: 'செதுக்குதல் & வடிவமைப்பு' },
      { key: 'assembly', nameEn: 'Joinery & Assembly', nameTa: 'இணைப்பு & பொருத்துதல்' },
      { key: 'sanding_polishing', nameEn: 'Sanding & Varnishing', nameTa: 'தேய்த்தல் & பாலிஷ்' },
      { key: 'packing', nameEn: 'Packing', nameTa: 'பேக்கிங்' },
    ],
  },
};

const CLUSTER_IDS = Object.keys(CLUSTERS);

function getClusterConfig(clusterId) {
  return CLUSTERS[clusterId] || null;
}

function getCategoryConfig(clusterId, categoryKey) {
  const cluster = getClusterConfig(clusterId);
  if (!cluster) return null;
  return cluster.categories.find((c) => c.key === categoryKey) || null;
}

function getStageConfig(clusterId, stageKey) {
  const cluster = getClusterConfig(clusterId);
  if (!cluster) return null;
  return cluster.workflowStages.find((s) => s.key === stageKey) || null;
}

module.exports = {
  CLUSTERS,
  CLUSTER_IDS,
  getClusterConfig,
  getCategoryConfig,
  getStageConfig,
};
