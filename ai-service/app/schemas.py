from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class TranslateRequest(BaseModel):
    text: str = ""
    sourceLang: str = "en"
    targetLang: str = "ta"


class BatchTranslateRequest(BaseModel):
    texts: List[str] = Field(default_factory=list)
    sourceLang: str = "en"
    targetLang: str = "ta"


class HistoricalBatch(BaseModel):
    productNameEn: str = ""
    productNameTa: str = ""
    quantityProduced: float = 0
    quantitySold: float = 0
    materialCostUsed: float = 0
    loadCostUsed: float = 0
    laborCostAllocated: float = 0
    costPerUnit: float = 0
    unitSellingPrice: float = 0


class StockSnapshotItem(BaseModel):
    categoryKey: str = ""
    nameEn: str = ""
    nameTa: str = ""
    isLoadResource: bool = False
    quantity: Optional[float] = None
    totalCost: float = 0


class BilingualText(BaseModel):
    en: str
    ta: str


class ProfitLossRequest(BaseModel):
    clusterId: str
    clusterNameEn: str = ""
    clusterNameTa: str = ""
    rawMaterialCost: float = 0
    loadResourceCost: float = 0
    totalWages: float = 0
    totalRevenue: float = 0
    totalProduced: float = 0
    totalSold: float = 0
    defectRatePercent: float = 0
    stockItemsCount: int = 0
    historicalBatches: List[HistoricalBatch] = Field(default_factory=list)
    stockSnapshot: List[StockSnapshotItem] = Field(default_factory=list)
    overrides: Dict[str, Any] = Field(default_factory=dict)


class CostPredictionRequest(BaseModel):
    clusterId: str
    clusterNameEn: str = ""
    clusterNameTa: str = ""
    plannedQuantity: float = Field(..., gt=0)
    materialCost: float = Field(default=0, ge=0)
    loadCost: float = Field(default=0, ge=0)
    laborCost: float = Field(default=0, ge=0)
    expectedDefectRatePercent: float = Field(default=0, ge=0, le=95)
    targetMarginPercent: float = Field(default=25, ge=0, le=90)
    historicalBatches: List[HistoricalBatch] = Field(default_factory=list)


class ProductionSuggestionRequest(BaseModel):
    clusterId: str
    clusterNameEn: str = ""
    clusterNameTa: str = ""
    rawMaterialCost: float = 0
    loadResourceCost: float = 0
    totalWages: float = 0
    totalRevenue: float = 0
    totalProduced: float = 0
    totalSold: float = 0
    defectRatePercent: float = 0
    targetBudget: Optional[float] = None
    historicalBatches: List[HistoricalBatch] = Field(default_factory=list)
    stockSnapshot: List[StockSnapshotItem] = Field(default_factory=list)
