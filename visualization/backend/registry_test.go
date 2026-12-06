package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestDashboardReadsCurrentDocuments(t *testing.T) {
	db, err := openRegistry(filepath.Join(t.TempDir(), "workspaces.sqlite3"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	root := t.TempDir()
	name := filepath.Join(root, "research_question.md")
	write := func(text string) {
		t.Helper()
		if err := os.WriteFile(name, []byte(text), 0600); err != nil {
			t.Fatal(err)
		}
	}
	write("# First")
	registered, err := register(db, root, "First")
	if err != nil {
		t.Fatal(err)
	}
	renamed, err := register(db, root, "Renamed")
	if err != nil || renamed.ID != registered.ID {
		t.Fatalf("re-registration lost ID: %+v, %v", renamed, err)
	}
	handler := dashboard(db, "", 8765, "http://127.0.0.1:8766")
	get := func(host, path string) *httptest.ResponseRecorder {
		t.Helper()
		request := httptest.NewRequest(http.MethodGet, "http://"+host+path, nil)
		request.Header.Set("Origin", "http://127.0.0.1:8766")
		recorder := httptest.NewRecorder()
		handler.ServeHTTP(recorder, request)
		return recorder
	}
	write("# Updated")
	response := get("127.0.0.1:8765", "/api/workspaces/1")
	var result projectDocuments
	if err := json.Unmarshal(response.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if response.Code != 200 || result.Name != "Renamed" || result.Root != "" ||
		result.Documents["research_question.md"] != "# Updated" {
		t.Fatalf("unexpected response: %s", response.Body.String())
	}
	if response.Header().Get("Access-Control-Allow-Origin") != "http://127.0.0.1:8766" {
		t.Fatal("separately served frontend cannot read the API")
	}
	if get("example.com:8765", "/api/workspaces").Code != 403 {
		t.Fatal("incorrect host was accepted")
	}
}

func TestMarkdownFilesExcludeSymlinks(t *testing.T) {
	root, err := canonicalRoot(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	external := filepath.Join(t.TempDir(), "private.md")
	if err := os.WriteFile(external, []byte("private"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(external, filepath.Join(root, "research_question.md")); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(root, "evaluation_tasks"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(external, filepath.Join(root, "evaluation_tasks", "private.md")); err != nil {
		t.Fatal(err)
	}
	files, err := markdownFiles(root)
	if err != nil || len(files) != 0 {
		t.Fatalf("unexpected files: %v, error: %v", files, err)
	}
}
