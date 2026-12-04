#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <signal.h>
#include <stdbool.h>
#include <time.h>
#include "LeapC.h"

static volatile bool keep_running = true;

static void handle_sigint(int sig) {
    (void)sig;
    keep_running = false;
}

static long long now_ms(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (long long)ts.tv_sec * 1000LL + ts.tv_nsec / 1000000LL;
}

static void print_tracking_frame(const LEAP_TRACKING_EVENT *frame, bool raw_mode) {
    static const char *finger_names[5] = {
        "Pulgar ", "Indice ", "Medio  ", "Anular ", "Menique"
    };

    if (!raw_mode) {
        /* Limpia pantalla y vuelve arriba a la izquierda */
        printf("\033[2J\033[H");
    }

    printf("=== Ultraleap / Leap Motion Viewer ===  (Ctrl+C para salir)\n");
    printf("Frame: %-8lld | FPS: %6.1f | Manos detectadas: %u\n",
           (long long)frame->tracking_frame_id,
           frame->framerate,
           frame->nHands);
    printf("------------------------------------------------------------------------\n");

    if (frame->nHands == 0) {
        printf("  (Pon una mano sobre el sensor Leap Motion...)\n");
    }

    for (uint32_t i = 0; i < frame->nHands; i++) {
        const LEAP_HAND *hand = &frame->pHands[i];
        const char *side = (hand->type == eLeapHandType_Left) ? "IZQUIERDA" : "DERECHA  ";

        printf("\n[Mano #%u | %s | visible: %.1fs]\n",
               hand->id, side, hand->visible_time / 1000000.0);
        printf("  Palma Pos (mm) : X=%7.1f  Y=%7.1f  Z=%7.1f\n",
               hand->palm.position.x, hand->palm.position.y, hand->palm.position.z);
        printf("  Palma Vel(mm/s): X=%7.1f  Y=%7.1f  Z=%7.1f\n",
               hand->palm.velocity.x, hand->palm.velocity.y, hand->palm.velocity.z);
        printf("  Palma Normal   : (%5.2f, %5.2f, %5.2f) | Dir: (%5.2f, %5.2f, %5.2f)\n",
               hand->palm.normal.x, hand->palm.normal.y, hand->palm.normal.z,
               hand->palm.direction.x, hand->palm.direction.y, hand->palm.direction.z);
        printf("  Pinch: %4.2f (dist: %5.1f mm) | Grab (puno): %4.2f\n",
               hand->pinch_strength, hand->pinch_distance, hand->grab_strength);

        printf("  Dedos:\n");
        for (int d = 0; d < 5; d++) {
            const LEAP_DIGIT *digit = &hand->digits[d];
            const LEAP_VECTOR tip = digit->distal.next_joint;
            printf("    %s | Ext: %s | Punta (mm): X=%7.1f  Y=%7.1f  Z=%7.1f\n",
                   finger_names[d],
                   digit->is_extended ? "SI" : "NO",
                   tip.x, tip.y, tip.z);
        }
    }
    fflush(stdout);
}

static void print_tracking_json(const LEAP_TRACKING_EVENT *frame) {
    static const char *fnames[5] = { "thumb", "index", "middle", "ring", "pinky" };
    printf("{\"event\":\"tracking\",\"frame\":%lld,\"fps\":%.1f,\"hands\":[",
           (long long)frame->tracking_frame_id, frame->framerate);
    for (uint32_t i = 0; i < frame->nHands; i++) {
        const LEAP_HAND *h = &frame->pHands[i];
        if (i > 0) printf(",");
        printf("{\"id\":%u,\"type\":\"%s\",\"pinch\":%.3f,\"pinchDist\":%.1f,\"grab\":%.3f,"
               "\"palm\":{\"pos\":[%.2f,%.2f,%.2f],\"vel\":[%.2f,%.2f,%.2f],\"normal\":[%.3f,%.3f,%.3f]},"
               "\"fingers\":{",
               h->id,
               h->type == eLeapHandType_Left ? "left" : "right",
               h->pinch_strength, h->pinch_distance, h->grab_strength,
               h->palm.position.x, h->palm.position.y, h->palm.position.z,
               h->palm.velocity.x, h->palm.velocity.y, h->palm.velocity.z,
               h->palm.normal.x, h->palm.normal.y, h->palm.normal.z);
        for (int d = 0; d < 5; d++) {
            const LEAP_DIGIT *dig = &h->digits[d];
            const LEAP_VECTOR tip = dig->distal.next_joint;
            if (d > 0) printf(",");
            printf("\"%s\":{\"ext\":%s,\"tip\":[%.2f,%.2f,%.2f]}",
                   fnames[d], dig->is_extended ? "true" : "false",
                   tip.x, tip.y, tip.z);
        }
        printf("}}");
    }
    printf("]}\n");
    fflush(stdout);
}

int main(int argc, char **argv) {
    bool raw_mode = false;
    bool json_mode = false;
    for (int i = 1; i < argc; i++) {
        if (strcmp(argv[i], "--raw") == 0) {
            raw_mode = true;
        } else if (strcmp(argv[i], "--json") == 0) {
            json_mode = true;
        }
    }

    signal(SIGINT, handle_sigint);
    signal(SIGTERM, handle_sigint);

    LEAP_CONNECTION conn = NULL;
    eLeapRS result = LeapCreateConnection(NULL, &conn);
    if (result != eLeapRS_Success) {
        fprintf(stderr, "Error en LeapCreateConnection: 0x%x\n", result);
        return 1;
    }

    result = LeapOpenConnection(conn);
    if (result != eLeapRS_Success) {
        fprintf(stderr, "Error en LeapOpenConnection: 0x%x\n", result);
        LeapDestroyConnection(conn);
        return 1;
    }

    if (!json_mode) {
        printf("Conectando con ultraleap-hand-tracking-service (leapd)...\n");
        printf("Si no responde, asegurate de que el servicio este activo y el EULA aceptado.\n");
    }

    long long last_print = 0;
    long long min_interval = json_mode ? 33 : 66;
    LEAP_CONNECTION_MESSAGE msg;

    while (keep_running) {
        result = LeapPollConnection(conn, 100, &msg);
        if (result == eLeapRS_Timeout) {
            continue;
        }
        if (result != eLeapRS_Success) {
            fprintf(stderr, "Error en LeapPollConnection: 0x%x\n", result);
            break;
        }

        switch (msg.type) {
            case eLeapEventType_Connection:
                if (json_mode) { printf("{\"event\":\"status\",\"service\":true}\n"); fflush(stdout); }
                else printf("[OK] Conectado al servicio Ultraleap.\n");
                break;
            case eLeapEventType_ConnectionLost:
                if (json_mode) { printf("{\"event\":\"status\",\"service\":false,\"device\":false}\n"); fflush(stdout); }
                else printf("[!] Conexion perdida con el servicio Ultraleap.\n");
                break;
            case eLeapEventType_Device:
                if (json_mode) { printf("{\"event\":\"status\",\"service\":true,\"device\":true}\n"); fflush(stdout); }
                else printf("[OK] Dispositivo Leap Motion detectado (ID=%u).\n", msg.device_event->device.id);
                break;
            case eLeapEventType_DeviceLost:
                if (json_mode) { printf("{\"event\":\"status\",\"device\":false}\n"); fflush(stdout); }
                else printf("[!] Dispositivo Leap Motion desconectado.\n");
                break;
            case eLeapEventType_Tracking: {
                long long now = now_ms();
                if (now - last_print >= min_interval) {
                    if (json_mode) print_tracking_json(msg.tracking_event);
                    else print_tracking_frame(msg.tracking_event, raw_mode);
                    last_print = now;
                }
                break;
            }
            default:
                break;
        }
    }

    if (!json_mode) printf("\nCerrando conexion...\n");
    LeapCloseConnection(conn);
    LeapDestroyConnection(conn);
    return 0;
}
