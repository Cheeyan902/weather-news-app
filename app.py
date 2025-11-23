# app.py
from flask import Flask, render_template, request, jsonify
import requests
from datetime import datetime, timedelta
import json

app = Flask(__name__)

# API Configuration
WEATHER_API_KEY = "d00cf0f3fcd8f387b6e6ed47b6fbdb63"
NEWS_API_KEY = "c4af0b73a6e84020b5fc1476ab2ddc9a"

WEATHER_BASE_URL = "http://api.openweathermap.org/data/2.5"
NEWS_BASE_URL = "https://newsapi.org/v2"

# Enhanced cache
cache = {}
CACHE_DURATION = 300  # 5 minutes

def is_cache_valid(cache_key):
    """Check if cached data is still valid"""
    if cache_key not in cache:
        return False
    if 'timestamp' not in cache[cache_key]:
        return False
    time_diff = (datetime.now() - cache[cache_key]['timestamp']).total_seconds()
    return time_diff < CACHE_DURATION

def get_weather_icon_emoji(icon_code):
    """Convert OpenWeatherMap icon codes to emojis"""
    icon_map = {
        '01d': '☀️', '01n': '🌙',
        '02d': '⛅', '02n': '☁️',
        '03d': '☁️', '03n': '☁️',
        '04d': '☁️', '04n': '☁️',
        '09d': '🌧️', '09n': '🌧️',
        '10d': '🌦️', '10n': '🌧️',
        '11d': '⛈️', '11n': '⛈️',
        '13d': '❄️', '13n': '❄️',
        '50d': '🌫️', '50n': '🌫️'
    }
    return icon_map.get(icon_code, '🌤️')

@app.route('/')
def index():
    """Render the main dashboard"""
    return render_template('index.html')

@app.route('/api/weather')
def api_weather():
    """Get weather data for a city"""
    try:
        city = request.args.get('city', 'Petaling Jaya')
        cache_key = f"weather_{city.lower()}"
        
        if is_cache_valid(cache_key):
            return jsonify(cache[cache_key]['data'])
        
        # Fetch current weather
        current_url = f"{WEATHER_BASE_URL}/weather"
        params = {
            'q': city,
            'appid': WEATHER_API_KEY,
            'units': 'metric'
        }
        
        current_response = requests.get(current_url, params=params, timeout=10)
        current_response.raise_for_status()
        current_data = current_response.json()
        
        # Fetch 5-day forecast
        forecast_url = f"{WEATHER_BASE_URL}/forecast"
        forecast_response = requests.get(forecast_url, params=params, timeout=10)
        forecast_response.raise_for_status()
        forecast_data = forecast_response.json()
        
        # Process forecast
        daily_forecasts = []
        seen_dates = set()
        
        for item in forecast_data['list']:
            date = datetime.fromtimestamp(item['dt']).date()
            hour = datetime.fromtimestamp(item['dt']).hour
            
            if date not in seen_dates and 11 <= hour <= 13:
                daily_forecasts.append({
                    'date': date.strftime('%a, %b %d'),
                    'temp': round(item['main']['temp']),
                    'description': item['weather'][0]['description'].title(),
                    'icon': item['weather'][0]['icon'],
                    'emoji': get_weather_icon_emoji(item['weather'][0]['icon'])
                })
                seen_dates.add(date)
            
            if len(daily_forecasts) >= 5:
                break
        
        weather_result = {
            'success': True,
            'city': current_data['name'],
            'country': current_data['sys']['country'],
            'temperature': round(current_data['main']['temp']),
            'feels_like': round(current_data['main']['feels_like']),
            'temp_min': round(current_data['main']['temp_min']),
            'temp_max': round(current_data['main']['temp_max']),
            'description': current_data['weather'][0]['description'].title(),
            'icon': current_data['weather'][0]['icon'],
            'emoji': get_weather_icon_emoji(current_data['weather'][0]['icon']),
            'humidity': current_data['main']['humidity'],
            'pressure': current_data['main']['pressure'],
            'wind_speed': round(current_data['wind']['speed'] * 3.6, 1),
            'visibility': current_data.get('visibility', 0) / 1000,
            'sunrise': datetime.fromtimestamp(current_data['sys']['sunrise']).strftime('%H:%M'),
            'sunset': datetime.fromtimestamp(current_data['sys']['sunset']).strftime('%H:%M'),
            'forecast': daily_forecasts,
            'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        }
        
        cache[cache_key] = {
            'data': weather_result,
            'timestamp': datetime.now()
        }
        
        return jsonify(weather_result)
        
    except requests.exceptions.HTTPError as e:
        return jsonify({
            'success': False,
            'error': f'City not found. Please check the spelling and try again.'
        }), 404
    except requests.exceptions.RequestException as e:
        return jsonify({
            'success': False,
            'error': f'Network error. Please check your connection.'
        }), 500
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Server error: {str(e)}'
        }), 500

@app.route('/api/news')
def api_news():
    """Get news articles - FIXED for all countries"""
    try:
        category = request.args.get('category', 'technology')
        country = request.args.get('country', 'us')
        search_query = request.args.get('q', '')
        page_size = request.args.get('pageSize', '12')
        
        cache_key = f"news_{category}_{country}_{search_query}"
        
        if is_cache_valid(cache_key):
            return jsonify(cache[cache_key]['data'])
        
        # Determine endpoint
        if search_query:
            url = f"{NEWS_BASE_URL}/everything"
            params = {
                'apiKey': NEWS_API_KEY,
                'q': search_query,
                'language': 'en',
                'sortBy': 'publishedAt',
                'pageSize': page_size
            }
        else:
            # Use top-headlines for specific country+category
            url = f"{NEWS_BASE_URL}/top-headlines"
            params = {
                'apiKey': NEWS_API_KEY,
                'pageSize': page_size
            }
            
            # Handle countries that don't support category filtering
            countries_without_category = ['my', 'sg', 'in', 'jp']
            
            if country in countries_without_category:
                # For these countries, only use country parameter
                params['country'] = country
            else:
                # For US, GB, CA, AU - use both country and category
                params['country'] = country
                params['category'] = category
        
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()
        data = response.json()
        
        if data['status'] != 'ok':
            return jsonify({
                'success': False,
                'error': 'News API returned an error',
                'articles': []
            }), 500
        
        # Process articles
        articles = []
        for idx, article in enumerate(data['articles']):
            if not article.get('title') or article['title'] == '[Removed]':
                continue
            
            pub_date = 'Unknown'
            time_ago = ''
            if article.get('publishedAt'):
                try:
                    dt = datetime.strptime(article['publishedAt'], '%Y-%m-%dT%H:%M:%SZ')
                    pub_date = dt.strftime('%B %d, %Y')
                    
                    diff = datetime.now() - dt
                    if diff.days > 0:
                        time_ago = f"{diff.days}d ago"
                    elif diff.seconds >= 3600:
                        time_ago = f"{diff.seconds // 3600}h ago"
                    else:
                        time_ago = f"{diff.seconds // 60}m ago"
                except:
                    pass
            
            is_trending = False
            if article.get('publishedAt'):
                try:
                    dt = datetime.strptime(article['publishedAt'], '%Y-%m-%dT%H:%M:%SZ')
                    is_trending = (datetime.now() - dt) < timedelta(hours=6)
                except:
                    pass
            
            articles.append({
                'id': idx + 1,
                'title': article['title'][:200],
                'description': article.get('description', 'No description available.')[:300] if article.get('description') else 'No description available.',
                'url': article['url'],
                'image': article.get('urlToImage', ''),
                'source': article['source']['name'],
                'published': pub_date,
                'time_ago': time_ago,
                'trending': is_trending,
                'author': article.get('author', 'Unknown')
            })
        
        news_result = {
            'success': True,
            'articles': articles,
            'total': len(articles),
            'category': category,
            'country': country,
            'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        }
        
        cache[cache_key] = {
            'data': news_result,
            'timestamp': datetime.now()
        }
        
        return jsonify(news_result)
        
    except requests.exceptions.RequestException as e:
        return jsonify({
            'success': False,
            'error': f'Failed to fetch news. Please try again.',
            'articles': []
        }), 500
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Server error: {str(e)}',
            'articles': []
        }), 500

@app.route('/api/analytics')
def api_analytics():
    """Get reading analytics data"""
    # This would normally pull from a database
    # For now, return sample data structure
    return jsonify({
        'success': True,
        'reading_time': 45,  # minutes
        'articles_read': 12,
        'favorite_category': 'Technology',
        'reading_streak': 5  # days
    })

@app.route('/api/trending')
def api_trending():
    """Get trending topics"""
    try:
        categories = ['technology', 'business', 'science', 'health']
        trending_articles = []
        
        for cat in categories[:2]:  # Limit to 2 categories to save API calls
            cache_key = f"trending_{cat}"
            
            if not is_cache_valid(cache_key):
                url = f"{NEWS_BASE_URL}/top-headlines"
                params = {
                    'apiKey': NEWS_API_KEY,
                    'category': cat,
                    'country': 'us',
                    'pageSize': 3
                }
                
                response = requests.get(url, params=params, timeout=10)
                response.raise_for_status()
                data = response.json()
                
                cache[cache_key] = {
                    'data': data,
                    'timestamp': datetime.now()
                }
            else:
                data = cache[cache_key]['data']
            
            if data.get('articles'):
                for article in data['articles'][:3]:
                    if article.get('title') and article['title'] != '[Removed]':
                        trending_articles.append({
                            'title': article['title'][:100],
                            'category': cat,
                            'source': article['source']['name']
                        })
        
        return jsonify({
            'success': True,
            'trending': trending_articles[:10]
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/stats')
def api_stats():
    """Get application statistics"""
    try:
        cached_items = len(cache)
        
        stats = {
            'success': True,
            'total_articles': 247,
            'cached_requests': cached_items,
            'uptime': 'Running',
            'last_updated': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        }
        
        return jsonify(stats)
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.errorhandler(404)
def not_found(error):
    return render_template('index.html'), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({
        'success': False,
        'error': 'Internal server error'
    }), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8080, debug=False)