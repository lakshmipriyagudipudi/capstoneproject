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

    def explain_forecast(self):
        """
        Generate plain-English explainability for the production manager.
        Returns feature importances, driver rankings, and per-product narrative.
        """
        if self.processed_df is None:
            self.train_and_evaluate()

        # ── Feature importance from Random Forest ──
        ignore_cols = ['Record_ID', 'Date', 'Product_ID', 'Historical_Demand']
        feature_cols = [c for c in self.processed_df.columns if c not in ignore_cols]
        importances = self.model.feature_importances_

        # Friendly display names for every feature
        friendly_names = {
            'DayOfWeek':        'Day of the Week',
            'Month':            'Month of the Year',
            'DayOfMonth':       'Day of the Month',
            'Lag_1_Demand':     'Yesterday\'s Actual Demand',
            'Lag_7_Demand':     'Demand 7 Days Ago (Same Weekday)',
            'Rolling_7_Demand': '7-Day Rolling Average Demand',
            'Lag_1_Prod':       'Yesterday\'s Production Output',
            'Historical_Production': 'Historical Production Volume',
        }
        # Product one-hot columns
        prod_friendly = {
            'Product_P01': 'Product Mix – Smartphone X1',
            'Product_P02': 'Product Mix – Smartphone X2',
            'Product_P03': 'Product Mix – Smartphone X3',
        }
        friendly_names.update(prod_friendly)

        drivers = []
        for feat, imp in zip(feature_cols, importances):
            drivers.append({
                "feature": feat,
                "label": friendly_names.get(feat, feat.replace('_', ' ')),
                "importance": round(float(imp) * 100, 2),   # convert to percentage
            })
        drivers.sort(key=lambda x: x["importance"], reverse=True)

        # ── Top-3 drivers summary sentence ──
        top3 = drivers[:3]
        top3_labels = [d["label"] for d in top3]

        overall_summary = (
            f"The forecast is primarily driven by: "
            f"({1}) {top3_labels[0]} ({top3[0]['importance']:.1f}% influence), "
            f"({2}) {top3_labels[1]} ({top3[1]['importance']:.1f}% influence), and "
            f"({3}) {top3_labels[2]} ({top3[2]['importance']:.1f}% influence). "
            f"The model learned these patterns from {self.split_info.get('train_records', 'N/A')} "
            f"historical records and achieved an accuracy (R²) of {self.metrics.get('R2', 0):.0%}."
        )

        # ── Per-product plain-English narrative ──
        forecasts = self.predict_future_demand()
        df = self.processed_df

        product_explanations = {}
        product_names = {'P01': 'Smartphone X1', 'P02': 'Smartphone X2', 'P03': 'Smartphone X3'}

        for prod_id, prod_name in product_names.items():
            prod_df = df[df['Product_ID'] == prod_id].sort_values('Date')
            if len(prod_df) < 8:
                continue

            last_demand     = int(prod_df['Historical_Demand'].iloc[-1])
            lag7_demand     = int(prod_df['Lag_7_Demand'].iloc[-1]) if prod_df['Lag_7_Demand'].iloc[-1] == prod_df['Lag_7_Demand'].iloc[-1] else last_demand
            rolling_avg     = float(prod_df['Rolling_7_Demand'].iloc[-1])
            predicted       = forecasts.get(prod_id, 0)
            month_val       = int(prod_df['Month'].iloc[-1])
            day_of_week_val = int(prod_df['DayOfWeek'].iloc[-1])

            month_names = {1:'January',2:'February',3:'March',4:'April',5:'May',6:'June',
                           7:'July',8:'August',9:'September',10:'October',11:'November',12:'December'}
            day_names   = {0:'Monday',1:'Tuesday',2:'Wednesday',3:'Thursday',4:'Friday',5:'Saturday',6:'Sunday'}

            trend_direction = "stable"
            trend_icon = "→"
            if predicted > rolling_avg * 1.05:
                trend_direction = "rising above the recent average"
                trend_icon = "↑"
            elif predicted < rolling_avg * 0.95:
                trend_direction = "falling below the recent average"
                trend_icon = "↓"

            # Week pattern signal
            week_signal = ""
            if day_of_week_val >= 4:   # Friday / weekend
                week_signal = " End-of-week patterns suggest slightly lower production activity."
            elif day_of_week_val == 0:
                week_signal = " Monday patterns show a typical ramp-up in orders."

            narrative = (
                f"📦 {prod_name}: The model forecasts {predicted} units. "
                f"Yesterday's demand was {last_demand} units and the same day last week was {lag7_demand} units. "
                f"The 7-day rolling average is {rolling_avg:.0f} units, "
                f"so demand is {trend_direction} {trend_icon}. "
                f"Seasonal context: {month_names.get(month_val, '')} orders on a {day_names.get(day_of_week_val, '')}.{week_signal}"
            )

            # Key reasons list (manager-friendly bullets)
            reasons = []
            if top3[0]['feature'] in ('Lag_1_Demand', 'Rolling_7_Demand', 'Lag_7_Demand'):
                reasons.append(f"Recent demand momentum ({rolling_avg:.0f} unit 7-day avg) is the strongest signal.")
            if any(d['feature'] == 'Month' for d in top3):
                reasons.append(f"Month of year ({month_names.get(month_val, '')}") + " seasonal patterns are significant."
            if any(d['feature'] == 'DayOfWeek' for d in top3):
                reasons.append(f"Day-of-week effect ({day_names.get(day_of_week_val, '')}) is influencing this forecast.")
            if not reasons:
                reasons.append("Multiple historical demand patterns combined to produce this forecast.")

            product_explanations[prod_id] = {
                "product_name": prod_name,
                "forecasted_units": predicted,
                "last_actual_demand": last_demand,
                "same_day_last_week": lag7_demand,
                "rolling_7day_avg": round(rolling_avg, 1),
                "trend_direction": trend_direction,
                "trend_icon": trend_icon,
                "narrative": narrative,
                "key_reasons": reasons,
                "month": month_names.get(month_val, str(month_val)),
                "day_of_week": day_names.get(day_of_week_val, str(day_of_week_val)),
            }

        return {
            "feature_drivers": drivers,
            "top_3_drivers": top3,
            "overall_summary": overall_summary,
            "model_accuracy_r2": round(float(self.metrics.get('R2', 0)) * 100, 1),
            "model_accuracy_mae": self.metrics.get('MAE', 0),
            "training_records": self.split_info.get('train_records', 0),
            "train_period": f"{self.split_info.get('train_start','?')} → {self.split_info.get('train_end','?')}",
            "product_explanations": product_explanations,
        }


if __name__ == "__main__":
    forecaster = DemandForecaster()
    res = forecaster.train_and_evaluate()
    print("Baseline:", res["baseline_metrics"])
    print("Random Forest:", res["rf_metrics"])
    print("Future Demand:", forecaster.predict_future_demand())
    print("Explanation:", forecaster.explain_forecast())
