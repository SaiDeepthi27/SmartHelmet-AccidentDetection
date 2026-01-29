import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import f1_score, precision_score, recall_score, confusion_matrix
from sklearn.preprocessing import StandardScaler
import joblib

# --- Configuration ---
ACCEL_FILE = 'First route/First lap/BS_Route1_accelerometer_1.csv'
GYRO_FILE = 'First route/First lap/BS_Route1_gyroscope_1.csv'
RAW_FEATURES = ['Ax', 'Ay', 'Az', 'Gx', 'Gy', 'Gz']

WINDOW_SIZE = 100
STEP_SIZE = 50
RANDOM_SEED = 42

# =================================================================
# PHASE I: Data Integration and Cleaning
# =================================================================

def load_and_merge_data(accel_file, gyro_file):
    """Loads, cleans, and merges accelerometer and gyroscope data."""
    print("1. Loading and Merging Data...")

    # Accelerometer
    col_names_accel = ['Timestamp', 'id_accel', 'Ax', 'Ay', 'Az', 'mag_accel', 'extra']
    df_accel = pd.read_csv(accel_file, sep=';', header=None, names=col_names_accel, decimal=',')
    df_accel[['Ax', 'Ay', 'Az']] = df_accel[['Ax', 'Ay', 'Az']].apply(pd.to_numeric, errors='coerce')
    df_accel = df_accel.drop(columns=['id_accel', 'mag_accel', 'extra'])
    df_accel.set_index('Timestamp', inplace=True)

    # Gyroscope
    col_names_gyro = ['Timestamp', 'id_gyro', 'Gx', 'Gy', 'Gz', 'extra']
    df_gyro = pd.read_csv(gyro_file, sep=';', header=None, names=col_names_gyro, decimal=',')
    df_gyro[['Gx', 'Gy', 'Gz']] = df_gyro[['Gx', 'Gy', 'Gz']].apply(pd.to_numeric, errors='coerce')
    df_gyro = df_gyro.drop(columns=['id_gyro', 'extra'])
    df_gyro.set_index('Timestamp', inplace=True)

    # Merge & clean
    df_accel.dropna(inplace=True)
    df_gyro.dropna(inplace=True)
    df_combined = pd.merge(df_accel, df_gyro, left_index=True, right_index=True, how='outer')
    df_combined.interpolate(method='linear', inplace=True)
    df_combined.dropna(inplace=True)

    print(f"   -> Final merged samples: {len(df_combined)}")
    return df_combined


# =================================================================
# PHASE II: Feature Engineering and Adaptive Crash Labeling
# =================================================================

def create_features_and_labels(df, window_size, step_size, features):
    """Creates features and dynamically determines crash thresholds."""
    print("2. Creating Features via Windowing and Extraction...")

    segments = []
    accel_stds = []
    gyro_stds = []

    for i in range(0, len(df) - window_size, step_size):
        window = df[features].iloc[i : i + window_size]
        row_features = []

        for col in features:
            row_features.append(window[col].mean())
            row_features.append(window[col].std())
            row_features.append(window[col].max() - window[col].min())
            row_features.append(np.sum(np.abs(window[col])) / window_size)

        segments.append(row_features)
        accel_stds.append(window[['Ax', 'Ay', 'Az']].std().mean())
        gyro_stds.append(window[['Gx', 'Gy', 'Gz']].std().mean())

    X = pd.DataFrame(segments)
    accel_stds = np.array(accel_stds)
    gyro_stds = np.array(gyro_stds)

    # --- Auto-determine crash thresholds ---
    accel_threshold = np.percentile(accel_stds, 95)  # top 5% of high variance accel windows
    gyro_threshold = np.percentile(gyro_stds, 95)    # top 5% of high variance gyro windows

    print(f"   -> Auto-Detected Thresholds:")
    print(f"      Accel STD threshold = {accel_threshold:.3f}")
    print(f"      Gyro STD threshold  = {gyro_threshold:.3f}")

    # Label windows based on thresholds
    Y = pd.Series([
        1 if (a > accel_threshold or g > gyro_threshold) else 0
        for a, g in zip(accel_stds, gyro_stds)
    ])

    print(f"   -> Total Feature Windows Created (X rows): {len(X)}")
    print(f"   -> Crash Windows (Y=1): {Y.sum()}")
    return X, Y


# =================================================================
# PHASE III: Model Training and Evaluation
# =================================================================

def train_and_evaluate_model(X, Y):
    """Splits data, trains Random Forest, evaluates, and saves model."""
    print("3. Splitting Data (80% Train, 20% Test, Stratified Shuffle)...")

    X_train, X_test, y_train, y_test = train_test_split(
        X, Y,
        test_size=0.2,
        shuffle=True,
        stratify=Y,
        random_state=RANDOM_SEED
    )

    # Normalize features
    scaler = StandardScaler()
    X_train = scaler.fit_transform(X_train)
    X_test = scaler.transform(X_test)

    print("4. Training Random Forest Classifier (100 Trees, Balanced Classes)...")
    rfc_model = RandomForestClassifier(
        n_estimators=100,
        random_state=RANDOM_SEED,
        class_weight='balanced'
    )
    rfc_model.fit(X_train, y_train)

    y_pred = rfc_model.predict(X_test)

    # Evaluate
    precision = precision_score(y_test, y_pred, zero_division=0)
    recall = recall_score(y_test, y_pred, zero_division=0)
    f1 = f1_score(y_test, y_pred, zero_division=0)
    cm = confusion_matrix(y_test, y_pred)

    print("\n===========================================================")
    print("✅ MODEL TRAINING AND EVALUATION COMPLETE")
    print("===========================================================")
    print(f"Precision (Avoiding False Alarms): {precision:.4f}")
    print(f"Recall (Catching Real Accidents):   {recall:.4f}")
    print(f"F1-Score (Overall Balance):         {f1:.4f}")
    print("Confusion Matrix:")
    print(cm)

    print("\n--- Summary ---")
    print("This model adaptively determines crash thresholds from real IMU data.")
    print("F1-score indicates detection accuracy on real-like distributions.")

    # Save model and scaler
    joblib.dump(rfc_model, 'accident_detection_model.pkl')
    joblib.dump(scaler, 'scaler.pkl')
    print("\n💾 Model and scaler saved as 'accident_detection_model.pkl' and 'scaler.pkl'.")


# =================================================================
# MAIN EXECUTION
# =================================================================
if __name__ == '__main__':
    combined_data = load_and_merge_data(ACCEL_FILE, GYRO_FILE)
    X_features, Y_labels = create_features_and_labels(combined_data, WINDOW_SIZE, STEP_SIZE, RAW_FEATURES)
    train_and_evaluate_model(X_features, Y_labels)
