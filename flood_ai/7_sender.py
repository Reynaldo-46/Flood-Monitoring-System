import cv2
import json
import time
import requests
import csv
import os
from datetime import datetime, timezone

with open("calibration.json") as f:
    CAL = json.load(f)

from detect import detect_waterline, grab_frame, RTSP_URL

API_URL      = os.environ.get('BACKEND_URL', 'http://localhost:5000')
CAMERA_CODE  = os.environ.get('CAMERA_CODE', 'CAM-LUMBAN-01')
CAMERA_API_KEY = os.environ.get('CAMERA_API_KEY', 'Admin@1234')
INTERVAL     = int(os.environ.get('INTERVAL', '30'))
RTSP_URL_ENV = os.environ.get('RTSP_URL', '')

if RTSP_URL_ENV:
    RTSP_URL = RTSP_URL_ENV
EMAIL        = "mdrrmo@lumban.gov.ph"
PASSWORD     = "Admin@1234"
LOG_FILE     = "sender_log.csv"

def get_token():
    r = requests.post(f"{API_URL}/api/v1/auth/login", json={
        "email":    EMAIL,
        "password": PASSWORD,
    }, timeout=10)
    r.raise_for_status()
    token = r.json()["data"]["accessToken"]
    print(f"[Auth] Logged in successfully")
    return token

def send_reading(reading, camera_api_key):
    r = requests.post(
        f"{API_URL}/api/v1/readings/ingest",
        json={
            "camera_code":       CAMERA_CODE,
            "water_level_m":     reading["water_level_m"],
            "flood_level":       reading["flood_level"],
            "waterline_pixel_y": reading["waterline_pixel_y"],
            "confidence":        reading["confidence"],
            "captured_at":       datetime.now(timezone.utc).isoformat(),
        },
        headers={"X-API-Key": camera_api_key},
        timeout=10,
    )
    r.raise_for_status()
    return r.json()

def write_log(result, api_success, error=""):
    file_exists = os.path.exists(LOG_FILE)
    with open(LOG_FILE, "a", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=[
            "timestamp","water_level_m","flood_level",
            "confidence","api_success","error"
        ])
        if not file_exists:
            writer.writeheader()
        writer.writerow({
            "timestamp":     datetime.now().isoformat(),
            "water_level_m": result.get("water_level_m",""),
            "flood_level":   result.get("flood_level",""),
            "confidence":    result.get("confidence",""),
            "api_success":   api_success,
            "error":         error,
        })

def main():
    print("=== Lumban Flood Monitor — Live Sender ===")
    print(f"Sending to: {API_URL}")
    print(f"Camera: {CAMERA_CODE}")
    print(f"Interval: {INTERVAL}s")
    print("")

    print("Connecting to camera...")
    cap = cv2.VideoCapture(RTSP_URL, cv2.CAP_FFMPEG)
    cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)

    if not cap.isOpened():
        print("ERROR: Cannot connect to camera")
        return

    print("Camera connected.")
    print("Starting in 3 seconds...")
    time.sleep(3)
    print("")

    reading_count = 0

    while True:
        start = time.monotonic()

        frame = grab_frame(cap)

        if frame is None:
            print(f"[{datetime.now().strftime('%H:%M:%S')}] Frame failed — reconnecting...")
            cap.release()
            time.sleep(3)
            cap = cv2.VideoCapture(RTSP_URL, cv2.CAP_FFMPEG)
            cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
        else:
            result = detect_waterline(frame)
            reading_count += 1

            if result["success"]:
                try:
                    api_response = send_reading(result, CAMERA_API_KEY)
                    write_log(result, True)
                    print(
                        f"[{datetime.now().strftime('%H:%M:%S')}] "
                        f"#{reading_count:04d} "
                        f"Water: {result['water_level_m']:.3f}m | "
                        f"Status: {result['flood_level']:12s} | "
                        f"Confidence: {result['confidence']:.0%} | "
                        f"✓ Sent to API"
                    )
                except requests.exceptions.ConnectionError:
                    write_log(result, False, "API unreachable")
                    print(
                        f"[{datetime.now().strftime('%H:%M:%S')}] "
                        f"#{reading_count:04d} "
                        f"Water: {result['water_level_m']:.3f}m | "
                        f"Status: {result['flood_level']:12s} | "
                        f"✗ API unreachable — logged locally"
                    )
                except Exception as e:
                    write_log(result, False, str(e))
                    print(
                        f"[{datetime.now().strftime('%H:%M:%S')}] "
                        f"#{reading_count:04d} "
                        f"✗ API error: {e}"
                    )
            else:
                write_log({}, False, result["reason"])
                print(
                    f"[{datetime.now().strftime('%H:%M:%S')}] "
                    f"#{reading_count:04d} "
                    f"Detection failed — {result['reason']}"
                )

        elapsed = time.monotonic() - start
        time.sleep(max(0, INTERVAL - elapsed))

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("")
        print("Sender stopped.")