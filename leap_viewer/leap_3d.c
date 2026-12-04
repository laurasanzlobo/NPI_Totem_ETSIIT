#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdbool.h>
#include <math.h>
#include "raylib.h"
#include "raymath.h"
#include "LeapC.h"

#define MAX_HANDS 4
#define MM_TO_SCENE 0.01f

static inline Vector3 leap_to_vec3(LEAP_VECTOR v) {
    return (Vector3){ v.x * MM_TO_SCENE, v.y * MM_TO_SCENE, v.z * MM_TO_SCENE };
}

static void draw_hand_3d(const LEAP_HAND *hand) {
    bool is_left = (hand->type == eLeapHandType_Left);
    Color primary   = is_left ? (Color){  56, 189, 248, 255 } : (Color){ 251, 146,  60, 255 };
    Color bone_col  = is_left ? (Color){  14, 165, 233, 255 } : (Color){ 234,  88,  12, 255 };
    Color joint_col = is_left ? (Color){ 186, 230, 253, 255 } : (Color){ 254, 215, 170, 255 };
    Color arm_col   = (Color){ 148, 163, 184, 200 };

    /* Brazo (codo -> muneca) */
    Vector3 elbow = leap_to_vec3(hand->arm.prev_joint);
    Vector3 wrist = leap_to_vec3(hand->arm.next_joint);
    if (Vector3Distance(elbow, wrist) > 0.01f) {
        DrawCylinderEx(elbow, wrist, 0.15f, 0.11f, 10, arm_col);
        DrawSphere(elbow, 0.15f, arm_col);
        DrawSphere(wrist, 0.11f, joint_col);
    }

    /* Palma */
    Vector3 palm = leap_to_vec3(hand->palm.position);
    DrawSphere(palm, 0.17f, primary);

    /* Vector normal de la palma */
    Vector3 normal_end = Vector3Add(palm, (Vector3){
        hand->palm.normal.x * 0.45f,
        hand->palm.normal.y * 0.45f,
        hand->palm.normal.z * 0.45f
    });
    DrawCylinderEx(palm, normal_end, 0.02f, 0.005f, 6, YELLOW);

    /* Dedos y huesos */
    for (int d = 0; d < 5; d++) {
        const LEAP_DIGIT *digit = &hand->digits[d];

        for (int b = 0; b < 4; b++) {
            const LEAP_BONE *bone = &digit->bones[b];
            Vector3 p0 = leap_to_vec3(bone->prev_joint);
            Vector3 p1 = leap_to_vec3(bone->next_joint);
            float len = Vector3Distance(p0, p1);
            if (len < 0.001f) continue;

            float r = (b == 0) ? 0.045f : (0.055f - b * 0.006f);
            DrawCylinderEx(p0, p1, r, r * 0.85f, 8, (b == 0) ? arm_col : bone_col);
            DrawSphere(p0, r * 1.08f, joint_col);

            if (b == 3) {
                Color tip_col = digit->is_extended ? GREEN : RED;
                DrawSphere(p1, r * 1.2f, tip_col);
            }
        }
    }

    /* Indicador visual de pinch entre pulgar e indice */
    if (hand->pinch_strength > 0.35f) {
        Vector3 thumb_tip = leap_to_vec3(hand->thumb.distal.next_joint);
        Vector3 index_tip = leap_to_vec3(hand->index.distal.next_joint);
        Vector3 mid = Vector3Scale(Vector3Add(thumb_tip, index_tip), 0.5f);
        Color pinch_col = (hand->pinch_strength > 0.75f) ? LIME : GOLD;
        DrawSphere(mid, 0.06f + 0.06f * hand->pinch_strength, ColorAlpha(pinch_col, 0.85f));
    }
}

/* Mano sintetica animada para el modo Demo (tecla D) */
static void build_demo_hand(LEAP_HAND *hand, float t) {
    memset(hand, 0, sizeof(*hand));
    hand->id = 99;
    hand->type = eLeapHandType_Right;
    hand->confidence = 1.0f;

    float hover_y = 200.0f + 25.0f * sinf(t * 1.7f);
    float sway_x  = 35.0f * sinf(t * 0.9f);
    float curl    = 0.5f + 0.5f * sinf(t * 2.2f); /* 0 = abierta, 1 = cerrada */

    hand->grab_strength  = curl;
    hand->pinch_strength = (curl > 0.6f) ? (curl - 0.6f) * 2.5f : 0.0f;
    hand->pinch_distance = 80.0f * (1.0f - hand->pinch_strength);

    hand->palm.position = (LEAP_VECTOR){ .x = sway_x, .y = hover_y, .z = 0.0f };
    hand->palm.normal   = (LEAP_VECTOR){ .x = 0.0f, .y = -1.0f, .z = 0.0f };
    hand->palm.direction = (LEAP_VECTOR){ .x = 0.0f, .y = 0.0f, .z = -1.0f };

    hand->arm.prev_joint = (LEAP_VECTOR){ .x = sway_x, .y = hover_y - 40.0f, .z = 260.0f };
    hand->arm.next_joint = (LEAP_VECTOR){ .x = sway_x, .y = hover_y - 10.0f, .z = 65.0f };

    const float spread_x[5] = { -55.0f, -28.0f, -4.0f, 20.0f, 42.0f };
    const float base_z[5]   = {  20.0f,  -5.0f, -8.0f, -4.0f,  5.0f };
    const float seg_len[5]  = {  28.0f,  32.0f, 36.0f, 33.0f, 26.0f };

    for (int d = 0; d < 5; d++) {
        LEAP_DIGIT *digit = &hand->digits[d];
        digit->finger_id = d;
        digit->is_extended = (curl < 0.55f) ? 1 : 0;

        LEAP_VECTOR cur = {
            .x = sway_x + spread_x[d] * 0.55f,
            .y = hover_y - 5.0f,
            .z = base_z[d] + 45.0f
        };

        float angle = 0.0f;
        for (int b = 0; b < 4; b++) {
            float l = (b == 0) ? seg_len[d] * 1.15f : seg_len[d] * (1.0f - b * 0.16f);
            if (b > 0) {
                angle += curl * (d == 0 ? 0.45f : 0.72f);
            }
            float dx = (b == 0) ? spread_x[d] * 0.12f : 0.0f;
            float dy = -sinf(angle) * l;
            float dz = -cosf(angle) * l;

            LEAP_VECTOR nxt = { .x = cur.x + dx, .y = cur.y + dy, .z = cur.z + dz };
            digit->bones[b].prev_joint = cur;
            digit->bones[b].next_joint = nxt;
            cur = nxt;
        }
    }
}

int main(int argc, char **argv) {
    bool demo_mode = false;
    for (int i = 1; i < argc; i++) {
        if (strcmp(argv[i], "--demo") == 0) demo_mode = true;
    }

    /* Conexion LeapC */
    LEAP_CONNECTION conn = NULL;
    bool leap_init_ok = (LeapCreateConnection(NULL, &conn) == eLeapRS_Success &&
                         LeapOpenConnection(conn) == eLeapRS_Success);
    bool service_connected = false;
    bool device_connected  = false;

    LEAP_HAND latest_hands[MAX_HANDS];
    uint32_t latest_n_hands = 0;
    float latest_leap_fps = 0.0f;
    int64_t latest_frame_id = 0;

    /* Ventana Raylib */
    SetConfigFlags(FLAG_MSAA_4X_HINT | FLAG_WINDOW_RESIZABLE);
    InitWindow(1280, 760, "Ultraleap / Leap Motion 3D Viewer");
    SetTargetFPS(60);

    /* Camara orbital */
    float cam_yaw = 0.55f;
    float cam_pitch = 0.45f;
    float cam_dist = 6.2f;
    Vector3 cam_target = { 0.0f, 1.8f, 0.0f };

    Camera3D camera = { 0 };
    camera.up = (Vector3){ 0.0f, 1.0f, 0.0f };
    camera.fovy = 45.0f;
    camera.projection = CAMERA_PERSPECTIVE;

    while (!WindowShouldClose()) {
        /* Input camara y teclas */
        if (IsMouseButtonDown(MOUSE_BUTTON_LEFT)) {
            Vector2 delta = GetMouseDelta();
            cam_yaw   -= delta.x * 0.008f;
            cam_pitch += delta.y * 0.008f;
            if (cam_pitch >  1.45f) cam_pitch =  1.45f;
            if (cam_pitch < -0.35f) cam_pitch = -0.35f;
        }
        float wheel = GetMouseWheelMove();
        if (wheel != 0.0f) {
            cam_dist -= wheel * 0.45f;
            if (cam_dist < 1.8f) cam_dist = 1.8f;
            if (cam_dist > 16.0f) cam_dist = 16.0f;
        }
        if (IsKeyPressed(KEY_R)) {
            cam_yaw = 0.55f;
            cam_pitch = 0.45f;
            cam_dist = 6.2f;
        }
        if (IsKeyPressed(KEY_D)) {
            demo_mode = !demo_mode;
        }

        camera.target = cam_target;
        camera.position = (Vector3){
            cam_target.x + cam_dist * cosf(cam_pitch) * sinf(cam_yaw),
            cam_target.y + cam_dist * sinf(cam_pitch),
            cam_target.z + cam_dist * cosf(cam_pitch) * cosf(cam_yaw)
        };

        /* Poll no bloqueante de LeapC */
        if (leap_init_ok) {
            LEAP_CONNECTION_MESSAGE msg;
            for (int k = 0; k < 32; k++) {
                eLeapRS rs = LeapPollConnection(conn, 0, &msg);
                if (rs != eLeapRS_Success) break;

                switch (msg.type) {
                    case eLeapEventType_Connection:
                        service_connected = true;
                        break;
                    case eLeapEventType_ConnectionLost:
                        service_connected = false;
                        device_connected = false;
                        latest_n_hands = 0;
                        break;
                    case eLeapEventType_Device:
                        device_connected = true;
                        break;
                    case eLeapEventType_DeviceLost:
                        device_connected = false;
                        latest_n_hands = 0;
                        break;
                    case eLeapEventType_Tracking: {
                        const LEAP_TRACKING_EVENT *tr = msg.tracking_event;
                        latest_frame_id = tr->tracking_frame_id;
                        latest_leap_fps = tr->framerate;
                        uint32_t count = tr->nHands;
                        if (count > MAX_HANDS) count = MAX_HANDS;
                        latest_n_hands = count;
                        if (count > 0 && tr->pHands != NULL) {
                            memcpy(latest_hands, tr->pHands, count * sizeof(LEAP_HAND));
                        }
                        break;
                    }
                    default:
                        break;
                }
            }
        }

        /* Si esta activo el modo demo, generamos una mano sintetica */
        LEAP_HAND demo_hand;
        const LEAP_HAND *render_hands = latest_hands;
        uint32_t render_count = latest_n_hands;
        if (demo_mode) {
            build_demo_hand(&demo_hand, (float)GetTime());
            render_hands = &demo_hand;
            render_count = 1;
        }

        /* Dibujado */
        BeginDrawing();
        ClearBackground((Color){ 15, 23, 42, 255 });

        BeginMode3D(camera);
            DrawGrid(12, 0.5f);

            /* Ejes en el origen */
            DrawLine3D((Vector3){0,0,0}, (Vector3){0.6f,0,0}, RED);
            DrawLine3D((Vector3){0,0,0}, (Vector3){0,0.6f,0}, GREEN);
            DrawLine3D((Vector3){0,0,0}, (Vector3){0,0,0.6f}, BLUE);

            /* Modelo 3D del sensor Leap Motion en (0, 0, 0) */
            DrawCube((Vector3){0.0f, 0.06f, 0.0f}, 0.80f, 0.12f, 0.30f, (Color){ 30, 41, 59, 255 });
            DrawCubeWires((Vector3){0.0f, 0.06f, 0.0f}, 0.80f, 0.12f, 0.30f, (Color){ 100, 116, 139, 255 });
            Color led_col = device_connected ? LIME : (service_connected ? GOLD : RED);
            DrawSphere((Vector3){0.32f, 0.125f, 0.10f}, 0.025f, led_col);

            for (uint32_t i = 0; i < render_count; i++) {
                draw_hand_3d(&render_hands[i]);
            }
        EndMode3D();

        /* HUD 2D */
        DrawRectangle(14, 14, 410, 118, ColorAlpha(BLACK, 0.65f));
        DrawRectangleLines(14, 14, 410, 118, ColorAlpha(SKYBLUE, 0.4f));
        DrawText("Ultraleap / Leap Motion 3D Viewer", 26, 24, 18, RAYWHITE);

        const char *srv_txt = service_connected ? "Servicio leapd: CONECTADO" : "Servicio leapd: DESCONECTADO";
        Color srv_col = service_connected ? GREEN : RED;
        DrawText(srv_txt, 26, 50, 14, srv_col);

        const char *dev_txt = device_connected ? "Sensor USB: ACTIVO" : "Sensor USB: ESPERANDO";
        Color dev_col = device_connected ? LIME : ORANGE;
        DrawText(dev_txt, 235, 50, 14, dev_col);

        DrawText(TextFormat("Manos: %u | Frame: %lld | Leap FPS: %.1f | UI FPS: %d",
                            render_count, (long long)latest_frame_id, latest_leap_fps, GetFPS()),
                 26, 72, 13, LIGHTGRAY);
        DrawText("Raton izq: Rotar | Rueda: Zoom | R: Reset | D: Modo Demo", 26, 98, 12, SKYBLUE);

        if (demo_mode) {
            DrawRectangle(436, 14, 150, 30, ColorAlpha(ORANGE, 0.85f));
            DrawText("MODO DEMO (D)", 448, 22, 14, BLACK);
        }

        for (uint32_t i = 0; i < render_count && i < 2; i++) {
            const LEAP_HAND *h = &render_hands[i];
            int y = 144 + (int)i * 82;
            DrawRectangle(14, y, 270, 74, ColorAlpha(BLACK, 0.6f));
            DrawText(TextFormat("%s (#%u)", h->type == eLeapHandType_Left ? "Mano IZQUIERDA" : "Mano DERECHA", h->id),
                     24, y + 8, 14, h->type == eLeapHandType_Left ? SKYBLUE : ORANGE);
            DrawText(TextFormat("Palma: (%.0f, %.0f, %.0f) mm",
                                h->palm.position.x, h->palm.position.y, h->palm.position.z),
                     24, y + 28, 12, RAYWHITE);
            DrawText(TextFormat("Pinch: %.2f   Grab: %.2f", h->pinch_strength, h->grab_strength),
                     24, y + 48, 12, LIGHTGRAY);
        }

        EndDrawing();
    }

    CloseWindow();
    if (leap_init_ok) {
        LeapCloseConnection(conn);
        LeapDestroyConnection(conn);
    }
    return 0;
}
