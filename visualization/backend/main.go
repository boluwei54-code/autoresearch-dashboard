package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"strconv"
	"time"
)

func run(args []string) error {
	if len(args) == 0 {
		return errors.New("用法：go run . register [选项] <科研目录> | go run . serve [选项]")
	}
	options := flag.NewFlagSet(args[0], flag.ContinueOnError)
	dbPath := options.String("database", "../state/workspaces.sqlite3", "SQLite 登记库")
	switch args[0] {
	case "register":
		name := options.String("name", "", "项目名称")
		if err := options.Parse(args[1:]); err != nil {
			return err
		}
		if options.NArg() != 1 {
			return errors.New("register 需要一个科研目录")
		}
		db, err := openRegistry(*dbPath)
		if err != nil {
			return err
		}
		defer db.Close()
		item, err := register(db, options.Arg(0), *name)
		if err != nil {
			return err
		}
		return json.NewEncoder(os.Stdout).Encode(item)
	case "serve":
		port := options.Int("port", 8765, "本地端口")
		frontend := options.String("frontend", "../frontend", "前端静态资源目录")
		apiOnly := options.Bool("api-only", false, "只提供数据 API")
		frontendOnly := options.Bool("frontend-only", false, "只提供前端静态资源")
		origin := options.String("allow-origin", "", "独立前端的本机 HTTP origin")
		if err := options.Parse(args[1:]); err != nil {
			return err
		}
		if options.NArg() != 0 || *port < 1 || *port > 65535 {
			return errors.New("serve 只接受选项，端口须在 1 至 65535 之间")
		}
		if (*apiOnly && *frontendOnly) || (*origin != "" && (!loopbackOrigin(*origin) || *frontendOnly)) {
			return errors.New("服务模式冲突，或前端 origin 不是本机 HTTP 地址")
		}
		if *apiOnly {
			*frontend = ""
		} else if err := checkFrontend(*frontend); err != nil {
			return err
		}
		var db *sql.DB
		if !*frontendOnly {
			var err error
			db, err = openRegistry(*dbPath)
			if err != nil {
				return err
			}
			defer db.Close()
		}
		address := net.JoinHostPort("127.0.0.1", strconv.Itoa(*port))
		listener, err := net.Listen("tcp", address)
		if err != nil {
			return err
		}
		server := &http.Server{
			Handler: dashboard(db, *frontend, *port, *origin), ReadHeaderTimeout: 5 * time.Second,
			IdleTimeout: 45 * time.Second,
		}
		log.Printf("科研面板 http://%s/", address)
		return server.Serve(listener)
	default:
		return fmt.Errorf("未知命令 %q", args[0])
	}
}

func main() {
	if err := run(os.Args[1:]); err != nil && !errors.Is(err, flag.ErrHelp) {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
