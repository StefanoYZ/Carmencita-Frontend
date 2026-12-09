export interface Truck {
  truckId: number; truckCode: string; name: string; lengthCm: string; widthCm: string; heightCm: string;
  loadCapacityKg: string; status: string;
}
export interface LoadPackage {
  shipmentId: number; shipmentCode: string; lengthCm: string; widthCm: string; heightCm: string;
  weightKg: string; fragility: string; baseOrientation: string | null;
}
export interface PlacementInput {
  shipmentId: number; positionXCm: string; positionYCm: string; positionZCm: string; orientationCode: string;
}
export interface Placement extends PlacementInput {
  orientedLengthCm: string; orientedWidthCm: string; orientedHeightCm: string;
}
export interface LoadOrder {
  loadOrderId: number; loadOrderCode: string; truckId: number; driverUserId: number; originAgencyId: number;
  status: string; flowMode: 'TRAINING' | 'RECOMMENDATION'; currentRevision: number;
  truck: Truck; packages: LoadPackage[]; placements: Placement[]; totalWeightKg: string; volumeUtilization: string;
}
