"""Run the admin panel on loopback at Windows sign-in, without opening a browser."""
import uvicorn
from fastapi import FastAPI
from panel import router

if __name__ == "__main__":
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.include_router(router)
    uvicorn.run(app, host="127.0.0.1", port=8765, proxy_headers=True, forwarded_allow_ips="127.0.0.1",
                log_config=None, access_log=False)

