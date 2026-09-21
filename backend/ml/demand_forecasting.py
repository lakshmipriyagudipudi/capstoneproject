import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score
import os

class DemandForecaster:
    def __init__(self, data_path=None):
        if data_path is None:
            data_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "demand_history.csv")
        self.data_path = data_path
        self.model = RandomForestRegressor(n_estimators=100, random_state=42)
        self.processed_df = None
        self.split_info = {}
        self.metrics = {}
        self.baseline_metrics = {}

    def load_and_preprocess(self):
        df = pd.read_csv(self.data_path)
        # 1. Missing values & date parsing
        df = df.dropna().copy()
        df['Date'] = pd.to_datetime(df['Date'])
        df = df.sort_values(['Date', 'Product_ID']).reset_index(drop=True)
        
        # 2. Feature engineering per product
        feature_dfs = []
        for prod_id, group in df.groupby('Product_ID'):
            g = group.copy()
            g['DayOfWeek'] = g['Date'].dt.dayofweek
            g['Month'] = g['Date'].dt.month
            g['DayOfMonth'] = g['Date'].dt.day
            
            g['Lag_1_Demand'] = g['Historical_Demand'].shift(1)
            g['Lag_7_Demand'] = g['Historical_Demand'].shift(7)
            g['Rolling_7_Demand'] = g['Historical_Demand'].shift(1).rolling(window=7, min_periods=1).mean()
            g['Lag_1_Prod'] = g['Historical_Production'].shift(1)
            
            feature_dfs.append(g)
            
        full_df = pd.concat(feature_dfs).dropna().sort_values(['Date', 'Product_ID']).reset_index(drop=True)
        
        # Product one-hot encoding
        prod_dummies = pd.get_dummies(full_df['Product_ID'], prefix='Product')
        full_df = pd.concat([full_df, prod_dummies], axis=1)
        
        self.processed_df = full_df
        return full_df

    def train_and_evaluate(self, train_ratio=0.8):
        if self.processed_df is None:
            self.load_and_preprocess()
            
        df = self.processed_df
        
        # Chronological Time-Aware Split
        split_idx = int(len(df) * train_ratio)
        train_df = df.iloc[:split_idx]
        test_df = df.iloc[split_idx:]
        
        self.split_info = {
            "total_records": len(df),
            "train_records": len(train_df),
            "test_records": len(test_df),
            "train_start": train_df['Date'].min().strftime("%Y-%m-%d"),
            "train_end": train_df['Date'].max().strftime("%Y-%m-%d"),
            "test_start": test_df['Date'].min().strftime("%Y-%m-%d"),
            "test_end": test_df['Date'].max().strftime("%Y-%m-%d"),
            "split_ratio": train_ratio,
            "split_method": "Time-Aware Chronological Split"
        }
        
        ignore_cols = ['Record_ID', 'Date', 'Product_ID', 'Historical_Demand']
        feature_cols = [c for c in df.columns if c not in ignore_cols]
        
        X_train = train_df[feature_cols]
        y_train = train_df['Historical_Demand']
        X_test = test_df[feature_cols]
        y_test = test_df['Historical_Demand']
        
        # Baseline Model: Lag-1 Historical Demand
        baseline_preds = test_df['Lag_1_Demand']
        b_mae = mean_absolute_error(y_test, baseline_preds)
        b_rmse = root_mean_squared_error(y_test, baseline_preds)
        b_r2 = r2_score(y_test, baseline_preds)
        
        self.baseline_metrics = {
            "model_name": "Historical Lag-1 Baseline",
            "MAE": round(float(b_mae), 4),
            "RMSE": round(float(b_rmse), 4),
            "R2": round(float(b_r2), 4)
        }
        
        # Random Forest Regressor
        self.model.fit(X_train, y_train)
        rf_preds = self.model.predict(X_test)
        
        rf_mae = mean_absolute_error(y_test, rf_preds)
        rf_rmse = root_mean_squared_error(y_test, rf_preds)
        rf_r2 = r2_score(y_test, rf_preds)
        
        self.metrics = {
            "model_name": "Random Forest Regressor",
            "MAE": round(float(rf_mae), 4),
            "RMSE": round(float(rf_rmse), 4),
            "R2": round(float(rf_r2), 4)
        }
        
        test_results = test_df[['Date', 'Product_ID', 'Historical_Demand']].copy()
        test_results['Date'] = test_results['Date'].dt.strftime("%Y-%m-%d")
        test_results['Baseline_Prediction'] = baseline_preds.values
        test_results['RF_Prediction'] = np.round(rf_preds, 2)
        
        return {
            "split_info": self.split_info,
            "baseline_metrics": self.baseline_metrics,
            "rf_metrics": self.metrics,
            "test_results": test_results.to_dict(orient="records")
        }

    def predict_future_demand(self):
        if self.processed_df is None:
            self.train_and_evaluate()
            
        forecasts = {}
        ignore_cols = ['Record_ID', 'Date', 'Product_ID', 'Historical_Demand']
        feature_cols = [c for c in self.processed_df.columns if c not in ignore_cols]
        
        for prod_id in ["P01", "P02", "P03"]:
            prod_df = self.processed_df[self.processed_df['Product_ID'] == prod_id]
            if len(prod_df) > 0:
                X_last = prod_df[feature_cols].iloc[[-1]]
                pred = self.model.predict(X_last)[0]
                forecasts[prod_id] = int(np.round(pred))
            else:
                forecasts[prod_id] = 30
                
        return forecasts

if __name__ == "__main__":
    forecaster = DemandForecaster()
    res = forecaster.train_and_evaluate()
    print("Baseline:", res["baseline_metrics"])
    print("Random Forest:", res["rf_metrics"])
    print("Future Demand:", forecaster.predict_future_demand())
