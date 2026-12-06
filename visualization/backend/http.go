package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

func respond(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func problem(w http.ResponseWriter, status int, reason string) {
	respond(w, status, map[string]string{"error": reason})
}

func loopbackOrigin(origin string) bool {
	address, err := url.Parse(origin)
	return err == nil && address.Scheme == "http" && address.User == nil &&
		(address.Hostname() == "127.0.0.1" || address.Hostname() == "localhost") &&
		origin == address.Scheme+"://"+address.Host
}

func dashboard(db *sql.DB, frontend string, port int, allowedOrigin string) http.Handler {
	mux := http.NewServeMux()
	if db != nil {
		mountAPI(mux, db)
	}
	if frontend != "" {
		mountAssets(mux, frontend)
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host, requestedPort, _ := net.SplitHostPort(r.Host)
		if (host != "127.0.0.1" && host != "localhost") || requestedPort != strconv.Itoa(port) {
			problem(w, http.StatusForbidden, "仅在本机访问科研展示")
			return
		}
		if allowedOrigin != "" && r.Header.Get("Origin") == allowedOrigin {
			w.Header().Set("Access-Control-Allow-Origin", allowedOrigin)
			w.Header().Add("Vary", "Origin")
		}
		mux.ServeHTTP(w, r)
	})
}

func mountAPI(mux *http.ServeMux, db *sql.DB) {
	mux.HandleFunc("GET /api/workspaces", func(w http.ResponseWriter, _ *http.Request) {
		projects, err := listProjects(db)
		if err != nil {
			problem(w, http.StatusInternalServerError, "无法读取登记记录")
			return
		}
		respond(w, http.StatusOK, projects)
	})
	mux.HandleFunc("GET /api/workspaces/{id}", func(w http.ResponseWriter, r *http.Request) {
		id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
		if err != nil || id < 1 {
			problem(w, http.StatusNotFound, "未找到登记记录")
			return
		}
		item, err := readProject(db, id)
		switch {
		case errors.Is(err, sql.ErrNoRows):
			problem(w, http.StatusNotFound, "未找到登记记录")
		case err != nil:
			problem(w, http.StatusUnprocessableEntity, "无法读取已登记目录的 Markdown，请确认目录及编码")
		default:
			respond(w, http.StatusOK, item)
		}
	})
}

func mountAssets(mux *http.ServeMux, frontend string) {
	assets := http.FileServer(http.Dir(frontend))
	for _, asset := range []string{"/{$}", "/index.html", "/dashboard.mjs", "/research-graph.mjs", "/favicon.ico"} {
		mux.HandleFunc("GET "+asset, func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Cache-Control", "no-cache")
			if r.URL.Path == "/favicon.ico" {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			if strings.HasSuffix(r.URL.Path, ".mjs") {
				w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
			}
			assets.ServeHTTP(w, r)
		})
	}
}

func checkFrontend(path string) error {
	for _, file := range []string{"index.html", "dashboard.mjs", "research-graph.mjs"} {
		if _, err := os.Stat(filepath.Join(path, file)); err != nil {
			return err
		}
	}
	return nil
}
