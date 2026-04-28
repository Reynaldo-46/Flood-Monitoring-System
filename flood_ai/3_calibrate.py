import cv2
import numpy as np
import json

RTSP_URL = "rtsp://FloodMonitoring:FloodCam2026!@192.168.0.103:554/stream1"

print("=== Camera Calibration ===")
print("")
print("INSTRUCTIONS:")
print("  A window will open showing your camera feed.")
print("  Click TWO points on the marker that you know the real distance between.")
print("")
print("  EXAMPLE:")
print("    Click the TOP edge of the NORMAL (white) band")
print("    Click the TOP edge of the MONITOR (yellow) band")
print("    Those two points are 1.1 meters apart (3.1m - 2.0m = 1.1m)")
print("    Enter 1.1 when asked")
print("")
print("  The more accurate your click, the better the detection.")
print("")

points = []
display_frame = None

def click_event(event, x, y, flags, param):
    global points, display_frame

    if event == cv2.EVENT_LBUTTONDOWN:
        if len(points) >= 2:
            print("Already have 2 points. Close window and restart if needed.")
            return

        points.append((x, y))
        number = len(points)

        cv2.circle(display_frame, (x, y), 7, (0, 255, 255), -1)
        cv2.circle(display_frame, (x, y), 7, (0, 0, 0), 2)
        cv2.putText(display_frame, f"P{number}", (x + 10, y - 10),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)

        cv2.imshow("Calibration — Click 2 Points", display_frame)
        print(f"  Point {number} clicked at pixel: x={x}, y={y}")

        if len(points) == 2:
            cv2.line(display_frame, points[0], points[1], (0, 255, 255), 2)
            cv2.imshow("Calibration — Click 2 Points", display_frame)

            pixel_distance = abs(points[0][1] - points[1][1])
            print("")
            print(f"Pixel distance between your 2 points: {pixel_distance} px")
            print("")

            real_distance = float(input("Enter the REAL distance between those 2 points in METERS: "))

            px_per_meter     = pixel_distance / real_distance
            baseline_pixel_y = max(points[0][1], points[1][1])
            baseline_meters  = 3.1

            config = {
                "rtsp_url":          RTSP_URL,
                "baseline_pixel_y":  baseline_pixel_y,
                "baseline_meters":   baseline_meters,
                "px_per_meter":      round(px_per_meter, 4),
            }

            with open("calibration.json", "w") as f:
                json.dump(config, f, indent=2)

            print("")
            print("calibration.json saved!")
            print(f"  baseline_pixel_y = {baseline_pixel_y} px")
            print(f"  baseline_meters  = {baseline_meters} m")
            print(f"  px_per_meter     = {px_per_meter:.2f} px/m")
            print("")
            print("Close the window. Then run 4_tune_colors.py next.")

print("Grabbing frame from camera...")
cap = cv2.VideoCapture(RTSP_URL, cv2.CAP_FFMPEG)
cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)

if not cap.isOpened():
    print("ERROR: Cannot connect to camera. Run 1_test_camera.py first.")
    exit()

for _ in range(5):
    cap.grab()

ret, frame = cap.retrieve()
cap.release()

if not ret or frame is None:
    print("ERROR: Could not grab frame.")
    exit()

display_frame = frame.copy()

cv2.imshow("Calibration — Click 2 Points", display_frame)
cv2.setMouseCallback("Calibration — Click 2 Points", click_event)

print("Window opened. Click your 2 points on the marker.")
cv2.waitKey(0)
cv2.destroyAllWindows()