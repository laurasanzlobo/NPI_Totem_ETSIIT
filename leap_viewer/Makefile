CC = gcc
CFLAGS = -Wall -Wextra -O2 -I.
LDFLAGS = -L. -lLeapC -Wl,-rpath,'$$ORIGIN' -Wl,-rpath,/usr/lib/ultraleap-hand-tracking-service
RAYLIB_FLAGS = $(shell pkg-config --cflags --libs raylib) -lm

all: leap_viewer leap_3d

leap_viewer: leap_viewer.c LeapC.h
	$(CC) $(CFLAGS) -o $@ $< $(LDFLAGS)

leap_3d: leap_3d.c LeapC.h
	$(CC) $(CFLAGS) -o $@ $< $(LDFLAGS) $(RAYLIB_FLAGS)

clean:
	rm -f leap_viewer leap_3d
