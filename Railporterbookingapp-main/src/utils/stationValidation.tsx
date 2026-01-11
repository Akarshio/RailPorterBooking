import { RAILWAY_STATIONS } from './stations';
import { errorHandler, ErrorType } from './errorHandling';

export interface StationValidationResult {
  isValid: boolean;
  station?: any;
  suggestions: any[];
  error?: string;
}

export class StationValidator {
  private static instance: StationValidator;
  private stationCache: Map<string, any> = new Map();
  private validationCache: Map<string, StationValidationResult> = new Map();

  static getInstance(): StationValidator {
    if (!StationValidator.instance) {
      StationValidator.instance = new StationValidator();
    }
    return StationValidator.instance;
  }

  constructor() {
    this.initializeStationCache();
  }

  private initializeStationCache(): void {
    // Populate cache with station data
    RAILWAY_STATIONS.forEach(station => {
      // Cache by different identifiers
      this.stationCache.set(station.displayName.toLowerCase(), station);
      if (station.code) {
        this.stationCache.set(station.code.toLowerCase(), station);
      }
      if (station.name && station.name !== station.displayName) {
        this.stationCache.set(station.name.toLowerCase(), station);
      }
    });
  }

  validateStation(stationInput: string): StationValidationResult {
    if (!stationInput || stationInput.trim().length === 0) {
      const error = errorHandler.createError(
        ErrorType.VALIDATION_ERROR,
        'Station name is required',
        'EMPTY_STATION'
      );
      
      return {
        isValid: false,
        suggestions: [],
        error: 'Station name is required'
      };
    }

    const normalizedInput = stationInput.toLowerCase().trim();
    
    // Check cache first
    const cachedResult = this.validationCache.get(normalizedInput);
    if (cachedResult) {
      return cachedResult;
    }

    // Exact match
    const exactMatch = this.stationCache.get(normalizedInput);
    if (exactMatch) {
      const result: StationValidationResult = {
        isValid: true,
        station: exactMatch,
        suggestions: []
      };
      this.validationCache.set(normalizedInput, result);
      return result;
    }

    // Fuzzy matching and suggestions
    const suggestions = this.findSimilarStations(normalizedInput);
    
    if (suggestions.length === 0) {
      const error = errorHandler.createError(
        ErrorType.INVALID_STATION,
        `Invalid station: ${stationInput}`,
        'STATION_NOT_FOUND',
        { input: stationInput }
      );
      errorHandler.handleError(error);
    }

    const result: StationValidationResult = {
      isValid: false,
      suggestions: suggestions.slice(0, 5), // Top 5 suggestions
      error: suggestions.length > 0 
        ? `Did you mean one of these stations?`
        : `Station "${stationInput}" not found in IRCTC database`
    };

    this.validationCache.set(normalizedInput, result);
    return result;
  }

  private findSimilarStations(input: string): any[] {
    const suggestions: { station: any; score: number }[] = [];
    
    this.stationCache.forEach((station, key) => {
      const score = this.calculateSimilarity(input, key);
      if (score > 0.3) { // Threshold for similarity
        suggestions.push({ station, score });
      }
    });

    // Sort by similarity score and remove duplicates
    const uniqueStations = new Map();
    suggestions
      .sort((a, b) => b.score - a.score)
      .forEach(item => {
        if (!uniqueStations.has(item.station.id)) {
          uniqueStations.set(item.station.id, item.station);
        }
      });

    return Array.from(uniqueStations.values());
  }

  private calculateSimilarity(str1: string, str2: string): number {
    // Simple similarity calculation using character matching
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;
    
    if (longer.length === 0) return 1.0;
    
    // Check if one string contains the other
    if (longer.includes(shorter)) {
      return 0.8 + (shorter.length / longer.length) * 0.2;
    }
    
    // Check for word matches
    const words1 = str1.split(/\s+/);
    const words2 = str2.split(/\s+/);
    const matchingWords = words1.filter(word => 
      words2.some(w => w.includes(word) || word.includes(w))
    );
    
    if (matchingWords.length > 0) {
      return (matchingWords.length / Math.max(words1.length, words2.length)) * 0.7;
    }
    
    // Levenshtein distance for character similarity
    return this.levenshteinSimilarity(str1, str2);
  }

  private levenshteinSimilarity(str1: string, str2: string): number {
    const matrix = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    const maxLength = Math.max(str1.length, str2.length);
    return (maxLength - matrix[str2.length][str1.length]) / maxLength;
  }

  async validateStationAsync(stationInput: string): Promise<StationValidationResult> {
    // For future: Add server-side validation if needed
    return this.validateStation(stationInput);
  }

  getStationByCode(code: string): any | null {
    return this.stationCache.get(code.toLowerCase()) || null;
  }

  getStationByName(name: string): any | null {
    return this.stationCache.get(name.toLowerCase()) || null;
  }

  getAllStations(): any[] {
    return RAILWAY_STATIONS;
  }

  searchStations(query: string, limit: number = 10): any[] {
    if (!query || query.trim().length < 2) {
      return [];
    }

    const normalizedQuery = query.toLowerCase().trim();
    const results: { station: any; score: number }[] = [];

    this.stationCache.forEach((station, key) => {
      if (key.includes(normalizedQuery)) {
        const score = key.startsWith(normalizedQuery) ? 1.0 : 0.5;
        results.push({ station, score });
      }
    });

    // Remove duplicates and sort by relevance
    const uniqueResults = new Map();
    results
      .sort((a, b) => b.score - a.score)
      .forEach(item => {
        if (!uniqueResults.has(item.station.id)) {
          uniqueResults.set(item.station.id, item.station);
        }
      });

    return Array.from(uniqueResults.values()).slice(0, limit);
  }

  clearCache(): void {
    this.validationCache.clear();
  }
}

// React hook for station validation
export function useStationValidation() {
  const validator = StationValidator.getInstance();

  const validateStation = (stationInput: string): StationValidationResult => {
    return validator.validateStation(stationInput);
  };

  const searchStations = (query: string, limit?: number): any[] => {
    return validator.searchStations(query, limit);
  };

  const getStationByCode = (code: string): any | null => {
    return validator.getStationByCode(code);
  };

  return {
    validateStation,
    searchStations,
    getStationByCode,
    getAllStations: () => validator.getAllStations()
  };
}

export const stationValidator = StationValidator.getInstance();