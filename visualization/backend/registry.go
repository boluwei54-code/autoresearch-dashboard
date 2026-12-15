package main

import (
	"database/sql"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"unicode/utf8"

	_ "github.com/mattn/go-sqlite3"
)

type project struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
	Root string `json:"root,omitempty"`
}

var rootFiles = []string{
	"research_question.md", "benchmark_catalog.md",
	"benchmark_catalog/benchmark_catalog.md", "compute_resources.md",
}

var sections = []string{
	"investigations", "evaluation_tasks", "questions", "benchmarks", "methods", "constraints",
	"experiments", "analyses", "hypotheses", "decisions", "resources",
}

func openRegistry(path string) (*sql.DB, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return nil, err
	}
	db, err := sql.Open("sqlite3", path)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	if _, err := db.Exec(`CREATE TABLE IF NOT EXISTS workspaces (
		id INTEGER PRIMARY KEY, root TEXT NOT NULL UNIQUE, name TEXT NOT NULL
	)`); err != nil {
		db.Close()
		return nil, err
	}
	return db, nil
}

func canonicalRoot(root string) (string, error) {
	if root == "~" || strings.HasPrefix(root, "~/") {
		home, err := os.UserHomeDir()
		if err != nil {
			return "", err
		}
		root = filepath.Join(home, strings.TrimPrefix(strings.TrimPrefix(root, "~"), "/"))
	}
	path, err := filepath.Abs(root)
	if err != nil {
		return "", err
	}
	path, err = filepath.EvalSymlinks(path)
	if err != nil {
		return "", err
	}
	info, err := os.Stat(path)
	if err != nil {
		return "", err
	}
	if !info.IsDir() {
		return "", errors.New("登记的科研目录不存在")
	}
	return path, nil
}

// Publish only known Markdown sections. A symlink is never treated as a document or directory.
func markdownFiles(root string) ([]string, error) {
	var files []string
	for _, name := range rootFiles {
		path := filepath.Join(root, name)
		info, err := os.Lstat(path)
		if errors.Is(err, fs.ErrNotExist) {
			continue
		}
		if err != nil {
			return nil, err
		}
		if !info.Mode().IsRegular() {
			continue
		}
		resolved, err := filepath.EvalSymlinks(path)
		if err != nil {
			return nil, err
		}
		if resolved == path {
			files = append(files, name)
		}
	}
	for _, section := range sections {
		dir := filepath.Join(root, section)
		info, err := os.Lstat(dir)
		if errors.Is(err, fs.ErrNotExist) {
			continue
		}
		if err != nil {
			return nil, err
		}
		if !info.IsDir() {
			continue
		}
		err = filepath.WalkDir(dir, func(path string, entry fs.DirEntry, walkErr error) error {
			if walkErr != nil {
				return walkErr
			}
			if entry.Type().IsRegular() && filepath.Ext(path) == ".md" {
				name, err := filepath.Rel(root, path)
				if err != nil {
					return err
				}
				files = append(files, filepath.ToSlash(name))
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
	}
	return files, nil
}

func register(db *sql.DB, root, name string) (project, error) {
	root, err := canonicalRoot(root)
	if err != nil {
		return project{}, err
	}
	files, err := markdownFiles(root)
	if err != nil {
		return project{}, err
	}
	if len(files) == 0 {
		return project{}, errors.New("请选择包含约定科研 Markdown 的根目录")
	}
	if name == "" {
		name = filepath.Base(root)
	}
	name = strings.TrimSpace(name)
	if name == "" {
		return project{}, errors.New("项目名称不能为空")
	}
	row := db.QueryRow(`INSERT INTO workspaces(root,name) VALUES (?,?)
		ON CONFLICT(root) DO UPDATE SET name=excluded.name RETURNING id,name,root`, root, name)
	var result project
	err = row.Scan(&result.ID, &result.Name, &result.Root)
	return result, err
}

func listProjects(db *sql.DB) ([]project, error) {
	rows, err := db.Query("SELECT id,name FROM workspaces ORDER BY name,id")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	projects := make([]project, 0)
	for rows.Next() {
		var item project
		if err := rows.Scan(&item.ID, &item.Name); err != nil {
			return nil, err
		}
		projects = append(projects, item)
	}
	return projects, rows.Err()
}

type projectDocuments struct {
	project
	Documents map[string]string `json:"documents"`
}

func readProject(db *sql.DB, id int64) (projectDocuments, error) {
	var item project
	err := db.QueryRow("SELECT id,name,root FROM workspaces WHERE id=?", id).
		Scan(&item.ID, &item.Name, &item.Root)
	if err != nil {
		return projectDocuments{}, err
	}
	root, err := canonicalRoot(item.Root)
	if err != nil {
		return projectDocuments{}, err
	}
	if root != item.Root {
		return projectDocuments{}, errors.New("登记目录已被替换")
	}
	files, err := markdownFiles(root)
	if err != nil {
		return projectDocuments{}, err
	}
	scope, err := os.OpenRoot(root)
	if err != nil {
		return projectDocuments{}, err
	}
	defer scope.Close()
	docs := make(map[string]string, len(files))
	for _, name := range files {
		file, err := scope.Open(name)
		if err != nil {
			return projectDocuments{}, err
		}
		content, err := io.ReadAll(file)
		file.Close()
		if err != nil {
			return projectDocuments{}, err
		}
		if !utf8.Valid(content) {
			return projectDocuments{}, fmt.Errorf("%s 不是 UTF-8 Markdown", name)
		}
		docs[name] = string(content)
	}
	item.Root = ""
	return projectDocuments{project: item, Documents: docs}, nil
}
