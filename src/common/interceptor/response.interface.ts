export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  url?: string; 
  message: string;
  data?: T;
  timestamp: string;
}