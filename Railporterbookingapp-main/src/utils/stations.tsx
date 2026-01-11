// Centralized station list for RailPorter application
// This ensures consistency across all components

export interface Station {
  id: string;
  displayName: string;
  code?: string;
  state?: string;
  region?: string;
}

// Comprehensive list of railway stations in India
export const RAILWAY_STATIONS: Station[] = [
  // Major Metro Stations
  { id: 'new-delhi', displayName: 'New Delhi Railway Station', code: 'NDLS', state: 'Delhi', region: 'North' },
  { id: 'mumbai-central', displayName: 'Mumbai Central', code: 'BCT', state: 'Maharashtra', region: 'West' },
  { id: 'mumbai-cst', displayName: 'Mumbai CST (Victoria Terminus)', code: 'CSMT', state: 'Maharashtra', region: 'West' },
  { id: 'howrah', displayName: 'Howrah Junction', code: 'HWH', state: 'West Bengal', region: 'East' },
  { id: 'chennai-central', displayName: 'Chennai Central', code: 'MAS', state: 'Tamil Nadu', region: 'South' },
  { id: 'bangalore-city', displayName: 'Bangalore City Junction', code: 'SBC', state: 'Karnataka', region: 'South' },
  
  // Other Major Stations
  { id: 'pune', displayName: 'Pune Junction', code: 'PUNE', state: 'Maharashtra', region: 'West' },
  { id: 'hyderabad', displayName: 'Hyderabad Deccan', code: 'HYB', state: 'Telangana', region: 'South' },
  { id: 'ahmedabad', displayName: 'Ahmedabad Junction', code: 'ADI', state: 'Gujarat', region: 'West' },
  { id: 'jaipur', displayName: 'Jaipur Junction', code: 'JP', state: 'Rajasthan', region: 'North' },
  { id: 'lucknow', displayName: 'Lucknow Charbagh', code: 'LJN', state: 'Uttar Pradesh', region: 'North' },
  { id: 'kanpur', displayName: 'Kanpur Central', code: 'CNB', state: 'Uttar Pradesh', region: 'North' },
  { id: 'nagpur', displayName: 'Nagpur Junction', code: 'NGP', state: 'Maharashtra', region: 'Central' },
  { id: 'indore', displayName: 'Indore Junction', code: 'INDB', state: 'Madhya Pradesh', region: 'Central' },
  { id: 'bhopal', displayName: 'Bhopal Junction', code: 'BPL', state: 'Madhya Pradesh', region: 'Central' },
  { id: 'chandigarh', displayName: 'Chandigarh', code: 'CDG', state: 'Chandigarh', region: 'North' },
  
  // South India Stations
  { id: 'coimbatore', displayName: 'Coimbatore Junction', code: 'CBE', state: 'Tamil Nadu', region: 'South' },
  { id: 'mysore', displayName: 'Mysore Junction', code: 'MYS', state: 'Karnataka', region: 'South' },
  { id: 'thiruvananthapuram', displayName: 'Thiruvananthapuram Central', code: 'TVC', state: 'Kerala', region: 'South' },
  { id: 'kochi', displayName: 'Ernakulam Junction', code: 'ERS', state: 'Kerala', region: 'South' },
  { id: 'vijayawada', displayName: 'Vijayawada Junction', code: 'BZA', state: 'Andhra Pradesh', region: 'South' },
  { id: 'visakhapatnam', displayName: 'Visakhapatnam', code: 'VSKP', state: 'Andhra Pradesh', region: 'South' },
  { id: 'tirupati', displayName: 'Tirupati', code: 'TPTY', state: 'Andhra Pradesh', region: 'South' },
  
  // East India Stations
  { id: 'kolkata-sealdah', displayName: 'Sealdah', code: 'SDAH', state: 'West Bengal', region: 'East' },
  { id: 'bhubaneswar', displayName: 'Bhubaneswar', code: 'BBS', state: 'Odisha', region: 'East' },
  { id: 'guwahati', displayName: 'Guwahati', code: 'GHY', state: 'Assam', region: 'Northeast' },
  { id: 'patna', displayName: 'Patna Junction', code: 'PNBE', state: 'Bihar', region: 'East' },
  
  // North India Stations
  { id: 'amritsar', displayName: 'Amritsar Junction', code: 'ASR', state: 'Punjab', region: 'North' },
  { id: 'jammu', displayName: 'Jammu Tawi', code: 'JAT', state: 'Jammu & Kashmir', region: 'North' },
  { id: 'dehradun', displayName: 'Dehradun', code: 'DDN', state: 'Uttarakhand', region: 'North' },
  { id: 'haridwar', displayName: 'Haridwar Junction', code: 'HW', state: 'Uttarakhand', region: 'North' },
  { id: 'agra', displayName: 'Agra Cantt', code: 'AGC', state: 'Uttar Pradesh', region: 'North' },
  { id: 'varanasi', displayName: 'Varanasi Junction', code: 'BSB', state: 'Uttar Pradesh', region: 'North' },
  { id: 'allahabad', displayName: 'Prayagraj Junction', code: 'PRYJ', state: 'Uttar Pradesh', region: 'North' },
  
  // West India Stations
  { id: 'surat', displayName: 'Surat', code: 'ST', state: 'Gujarat', region: 'West' },
  { id: 'vadodara', displayName: 'Vadodara Junction', code: 'BRC', state: 'Gujarat', region: 'West' },
  { id: 'rajkot', displayName: 'Rajkot Junction', code: 'RJT', state: 'Gujarat', region: 'West' },
  { id: 'jodhpur', displayName: 'Jodhpur Junction', code: 'JU', state: 'Rajasthan', region: 'West' },
  { id: 'udaipur', displayName: 'Udaipur City', code: 'UDZ', state: 'Rajasthan', region: 'West' },
  { id: 'nashik', displayName: 'Nashik Road', code: 'NK', state: 'Maharashtra', region: 'West' },
  { id: 'aurangabad', displayName: 'Aurangabad', code: 'AWB', state: 'Maharashtra', region: 'West' },
  
  // Central India Stations
  { id: 'jabalpur', displayName: 'Jabalpur', code: 'JBP', state: 'Madhya Pradesh', region: 'Central' },
  { id: 'gwalior', displayName: 'Gwalior Junction', code: 'GWL', state: 'Madhya Pradesh', region: 'Central' },
  { id: 'raipur', displayName: 'Raipur Junction', code: 'R', state: 'Chhattisgarh', region: 'Central' },
  { id: 'bilaspur', displayName: 'Bilaspur Junction', code: 'BSP', state: 'Chhattisgarh', region: 'Central' }
];

// Helper functions for station management
export const getStationById = (id: string): Station | undefined => {
  return RAILWAY_STATIONS.find(station => station.id === id);
};

export const getStationDisplayName = (id: string): string => {
  const station = getStationById(id);
  return station ? station.displayName : id;
};

export const getStationsByRegion = (region: string): Station[] => {
  return RAILWAY_STATIONS.filter(station => station.region === region);
};

export const getStationsByState = (state: string): Station[] => {
  return RAILWAY_STATIONS.filter(station => station.state === state);
};

export const searchStations = (query: string): Station[] => {
  const lowerQuery = query.toLowerCase();
  return RAILWAY_STATIONS.filter(station => 
    station.displayName.toLowerCase().includes(lowerQuery) ||
    station.id.toLowerCase().includes(lowerQuery) ||
    (station.code && station.code.toLowerCase().includes(lowerQuery)) ||
    (station.state && station.state.toLowerCase().includes(lowerQuery))
  );
};

// Regions for grouping stations
export const REGIONS = [
  'North',
  'South', 
  'East',
  'West',
  'Central',
  'Northeast'
];

// States for filtering
export const STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Gujarat',
  'Jammu & Kashmir',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal'
];

// Function to format station for display in dropdowns
export const formatStationForSelect = (station: Station) => ({
  value: station.id,
  label: station.displayName,
  code: station.code,
  state: station.state,
  region: station.region
});

// Get all stations formatted for select components
export const getStationsForSelect = () => {
  return RAILWAY_STATIONS.map(formatStationForSelect);
};

// Initialize database with all station names for consistency
export const getAllStationIds = (): string[] => {
  return RAILWAY_STATIONS.map(station => station.id);
};

// Validate if a station ID exists
export const isValidStationId = (id: string): boolean => {
  return RAILWAY_STATIONS.some(station => station.id === id);
};

// Get stations sorted by popularity (major cities first)
export const getStationsByPopularity = (): Station[] => {
  const majorStations = [
    'new-delhi', 'mumbai-central', 'mumbai-cst', 'howrah', 'chennai-central', 
    'bangalore-city', 'pune', 'hyderabad', 'ahmedabad', 'jaipur', 'lucknow'
  ];
  
  const major = RAILWAY_STATIONS.filter(station => majorStations.includes(station.id));
  const others = RAILWAY_STATIONS.filter(station => !majorStations.includes(station.id));
  
  return [...major, ...others];
};